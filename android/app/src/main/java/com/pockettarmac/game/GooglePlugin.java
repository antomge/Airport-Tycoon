package com.pockettarmac.game;

import android.os.CancellationSignal;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/** « Continuer avec Google » : la feuille du téléphone, par-dessus le jeu. Rend un jeton, que le jeu échange avec Supabase. */
@CapacitorPlugin(name = "Google")
public class GooglePlugin extends Plugin {

    @PluginMethod
    public void signIn(PluginCall call) {
        String client = call.getString("client");
        String nonce = call.getString("nonce");
        if (client == null || nonce == null) {
            call.reject("client et nonce sont obligatoires");
            return;
        }
        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(new GetSignInWithGoogleOption.Builder(client).setNonce(nonce).build())
            .build();
        CredentialManager.create(getContext()).getCredentialAsync(
            getActivity(),
            request,
            new CancellationSignal(),
            ContextCompat.getMainExecutor(getContext()),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse response) {
                    Credential credential = response.getCredential();
                    if (!GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                        call.reject("réponse inattendue : " + credential.getType());
                        return;
                    }
                    answer(call, GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken(), null);
                }

                @Override
                public void onError(GetCredentialException e) {
                    // Google répond aussi « annulé » quand la clé de l'application ne correspond pas : la raison part avec
                    if (e instanceof GetCredentialCancellationException) answer(call, null, e.getMessage());
                    else call.reject(e.getMessage(), e);
                }
            }
        );
    }

    private static void answer(PluginCall call, String token, String why) {
        JSObject result = new JSObject();
        result.put("token", token == null ? JSObject.NULL : token);
        if (why != null) result.put("why", why);
        call.resolve(result);
    }
}
