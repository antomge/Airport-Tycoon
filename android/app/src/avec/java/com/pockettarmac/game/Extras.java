package com.pockettarmac.game;

import com.getcapacitor.BridgeActivity;

/** Ce que cette fabrication ajoute au jeu : les pubs choisies. */
final class Extras {

    static void register(BridgeActivity game) {
        game.registerPlugin(AdsPlugin.class);
    }
}
