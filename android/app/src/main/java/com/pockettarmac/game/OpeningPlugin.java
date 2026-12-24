package com.pockettarmac.game;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** L'écran d'ouverture : l'icône reste affichée jusqu'à ce que le jeu dise que sa carte est dessinée. */
@CapacitorPlugin(name = "Opening")
public class OpeningPlugin extends Plugin {

    static volatile boolean done = false;

    @Override
    public void load() {
        done = false;
    }

    @PluginMethod
    public void done(PluginCall call) {
        done = true;
        call.resolve();
    }
}
