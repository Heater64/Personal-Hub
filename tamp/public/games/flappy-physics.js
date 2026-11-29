(function (global) {
    'use strict';

    function gapTop(randomValue, groundY, gapHeight, groundClearance = 40, topClearance = 120) {
        const maximum = Math.max(topClearance, groundY - gapHeight - groundClearance);
        const sample = Math.min(1, Math.max(0, randomValue));
        return topClearance + sample * (maximum - topClearance);
    }

    global.FlappyPhysics = { gapTop };
})(window);
