package com.pockettarmac.game;

import android.os.Bundle;
import android.os.SystemClock;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** au-delà, on montre le jeu où qu'il en soit : l'icône ne reste jamais bloquée */
    private static final long PATIENCE_MS = 8000;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        long limit = SystemClock.uptimeMillis() + PATIENCE_MS;
        SplashScreen.installSplashScreen(this).setKeepOnScreenCondition(() -> !OpeningPlugin.done && SystemClock.uptimeMillis() < limit);
        registerPlugin(AdsPlugin.class);
        registerPlugin(GooglePlugin.class);
        registerPlugin(HapticPlugin.class);
        registerPlugin(OpeningPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
