(function () {
const StatusEffect = Packages.mindustry.type.StatusEffect;
const StatusEffects = Packages.mindustry.content.StatusEffects;
const Color = Packages.arc.graphics.Color;

const bonusDamageMultiplier = 0.5;
const flamible = extend(StatusEffect, "flamible", {
    update: function (unit, time) {
        if (unit.hasEffect(StatusEffects.burning)) {
            unit.damageContinuousPierce(StatusEffects.burning.damage * bonusDamageMultiplier);
        }
        if (unit.hasEffect(StatusEffects.melting)) {
            unit.damageContinuousPierce(StatusEffects.melting.damage * bonusDamageMultiplier);
        }
    }
});

flamible.color = Color.valueOf("d98a3a");
})();
