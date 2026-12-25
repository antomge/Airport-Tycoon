package com.pockettarmac.game;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.ads.mobile.sdk.MobileAds;
import com.google.android.libraries.ads.mobile.sdk.common.AdLoadCallback;
import com.google.android.libraries.ads.mobile.sdk.common.AdRequest;
import com.google.android.libraries.ads.mobile.sdk.common.FullScreenContentError;
import com.google.android.libraries.ads.mobile.sdk.common.LoadAdError;
import com.google.android.libraries.ads.mobile.sdk.common.RequestConfiguration;
import com.google.android.libraries.ads.mobile.sdk.initialization.InitializationConfig;
import com.google.android.libraries.ads.mobile.sdk.rewarded.RewardedAd;
import com.google.android.libraries.ads.mobile.sdk.rewarded.RewardedAdEventCallback;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

/**
 * Les pubs choisies. Rien de Google ne démarre avant que le joueur en demande une : d'abord l'accord européen, puis la pub.
 * Préparer et montrer sont deux demandes : entre les deux, le joueur a pu changer d'avis.
 */
@CapacitorPlugin(name = "Ads")
public class AdsPlugin extends Plugin {

    private static final long PATIENCE_MS = 15000;
    /** une pub chargée est périmée au bout d'une heure */
    private static final long FRESH_MS = 50 * 60 * 1000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private boolean started = false;
    /** prête à être montrée, et depuis quand */
    private RewardedAd ad = null;
    private long since = 0;

    /** Rend `why` si aucune pub n'est prête. */
    @PluginMethod
    public void ready(PluginCall call) {
        main.post(() -> {
            if (ad != null && SystemClock.elapsedRealtime() - since < FRESH_MS) {
                answer(call, "why", null);
                return;
            }
            agree(() -> {
                if (consent().canRequestAds()) start(() -> load(call));
                else answer(call, "why", "le joueur n'a pas donné son accord");
            }, why -> answer(call, "why", why));
        });
    }

    /** Rend `end` : « seen » si elle a été regardée jusqu'au bout, « left » si le joueur l'a quittée, « none » si elle n'a pas pu se montrer. */
    @PluginMethod
    public void show(PluginCall call) {
        main.post(() -> {
            RewardedAd shown = ad;
            ad = null;
            if (shown == null) {
                answer(call, "end", "none");
                return;
            }
            boolean[] earned = { false };
            shown.setAdEventCallback(new RewardedAdEventCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    main.post(() -> answer(call, "end", earned[0] ? "seen" : "left"));
                }

                @Override
                public void onAdFailedToShowFullScreenContent(FullScreenContentError error) {
                    main.post(() -> answer(call, "end", "none"));
                }
            });
            shown.show(getActivity(), reward -> earned[0] = true);
        });
    }

    /** Rouvre le choix fait sur les pubs, là où la loi en demande un. */
    @PluginMethod
    public void choices(PluginCall call) {
        main.post(() -> agree(() -> {
            boolean needed = consent().getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
            if (!needed) shown(call, false);
            else UserMessagingPlatform.showPrivacyOptionsForm(getActivity(), error -> shown(call, error == null));
        }, why -> shown(call, false)));
    }

    private interface Refusal { void because(String why); }

    private ConsentInformation consent() {
        return UserMessagingPlatform.getConsentInformation(getContext());
    }

    /** Demande à Google si un accord est nécessaire ici, et le fait signer au joueur si ce n'est pas déjà fait. */
    private void agree(Runnable then, Refusal otherwise) {
        Activity activity = getActivity();
        consent().requestConsentInfoUpdate(
            activity,
            new ConsentRequestParameters.Builder().build(),
            () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, error -> then.run()),
            // hors ligne : un accord déjà donné reste valable
            error -> { if (consent().canRequestAds()) then.run(); else otherwise.because(error.getMessage()); }
        );
    }

    private void start(Runnable then) {
        if (started) {
            then.run();
            return;
        }
        started = true;
        String app = getContext().getString(R.string.ads_app);
        // Google demande de ne pas le faire sur le fil de l'écran, qui se figerait
        new Thread(() -> {
            MobileAds.initialize(getContext(), new InitializationConfig.Builder(app).build(), status -> {});
            MobileAds.setRequestConfiguration(new RequestConfiguration.Builder()
                .setMaxAdContentRating(RequestConfiguration.MaxAdContentRating.MAX_AD_CONTENT_RATING_G).build());
            main.post(then);
        }).start();
    }

    private void load(PluginCall call) {
        boolean[] waiting = { true };
        Refusal finish = why -> main.post(() -> {
            if (waiting[0]) answer(call, "why", why);
            waiting[0] = false;
        });
        main.postDelayed(() -> finish.because("aucune pub à temps"), PATIENCE_MS);
        RewardedAd.load(new AdRequest.Builder(getContext().getString(R.string.ads_unit)).build(), new AdLoadCallback<RewardedAd>() {
            @Override
            public void onAdLoaded(RewardedAd loaded) {
                // même en retard, elle servira à la prochaine demande
                main.post(() -> { ad = loaded; since = SystemClock.elapsedRealtime(); });
                finish.because(null);
            }

            @Override
            public void onAdFailedToLoad(LoadAdError error) {
                finish.because(error.getMessage());
            }
        });
    }

    private static void answer(PluginCall call, String key, String value) {
        JSObject result = new JSObject();
        result.put(key, value == null ? JSObject.NULL : value);
        call.resolve(result);
    }

    private static void shown(PluginCall call, boolean yes) {
        JSObject result = new JSObject();
        result.put("shown", yes);
        call.resolve(result);
    }
}
