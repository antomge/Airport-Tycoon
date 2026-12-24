package com.pockettarmac.game;

import android.os.Build;
import android.view.HapticFeedbackConstants;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Le retour tactile du téléphone. Ne demande aucune permission, et se tait si le joueur l'a coupé dans ses réglages. */
@CapacitorPlugin(name = "Haptic")
public class HapticPlugin extends Plugin {

    @PluginMethod(returnType = PluginMethod.RETURN_NONE)
    public void play(PluginCall call) {
        int effect = switch (call.getString("force", "light")) {
            case "strong" -> Build.VERSION.SDK_INT >= Build.VERSION_CODES.R ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.LONG_PRESS;
            case "medium" -> HapticFeedbackConstants.VIRTUAL_KEY;
            default -> HapticFeedbackConstants.CLOCK_TICK;
        };
        getBridge().executeOnMainThread(() -> getBridge().getWebView().performHapticFeedback(effect));
    }
}
