(function () {
const Core = Packages.arc.Core;
const Mathf = Packages.arc.math.Mathf;
const Angles = Packages.arc.math.Angles;
const Draw = Packages.arc.graphics.g2d.Draw;
const Log = Packages.arc.util.Log;
const UnitType = Packages.mindustry.type.UnitType;
const Weapon = Packages.mindustry.type.Weapon;
const Bullet = Packages.mindustry.entities.bullet.BasicBulletType;
const ArtilleryBullet = Packages.mindustry.entities.bullet.ArtilleryBulletType;
const MissileBullet = Packages.mindustry.entities.bullet.MissileBulletType;
const ShootAlternate = Packages.mindustry.entities.pattern.ShootAlternate;
const StatusEffects = Packages.mindustry.content.StatusEffects;
const Color = Packages.arc.graphics.Color;
const LegsUnit = Packages.mindustry.gen.LegsUnit;
const Sounds = Packages.mindustry.gen.Sounds;
const Fx = Packages.mindustry.content.Fx;
const Damage = Packages.mindustry.entities.Damage;
const Vars = Packages.mindustry.Vars;

function choice(unit, category, count) {
    return Mathf["randomSeed(long,int,int)"](unit.id * 31 + category * 7919, 0, (count || 6) - 1);
}

function hasSecondGun(unit) {
    return choice(unit, 8, 10) < 3;
}

function gunPosition(unit, slot) {
    const paired = hasSecondGun(unit);
    const side = choice(unit, 9, 2) === 0 ? -1 : 1;
    return {
        x: paired ? side * (slot === 0 ? 3 : -3) : (choice(unit, 10, 5) - 2) * 2,
        y: (choice(unit, 11 + slot, 3) - 1) * 2
    };
}

function healthFor(unit) {
    return Mathf["randomSeed(long,int,int)"](unit.id * 31 + 5 * 7919, 50, 200);
}

function createAbomination(name, ranged) {
    let bodies, limbs, legs, movingTracks, weapons;
    const type = extend(UnitType, name, {
        create: function (team) {
            const unit = this.super$create(team);
            unit.maxHealth = healthFor(unit);
            unit.health = unit.maxHealth;
            return unit;
        },
        update: function (unit) {
            this.super$update(unit);
            unit.maxHealth = healthFor(unit);
            unit.health = Math.min(unit.health, unit.maxHealth);
        },
        killed: function (unit) {
            this.super$killed(unit);
            if (Mathf["randomSeed(long,int,int)"](unit.id * 31 + 6 * 7919, 0, 9) !== 0) return;
            Fx.flakExplosion.at(unit.x, unit.y);
            if (!Vars.net.client()) {
                Damage.damage(unit.team, unit.x, unit.y, 16, 25 * Vars.state.rules.unitDamage(unit.team));
            }
        },
        load: function () {
            this.super$load();
            function regions(category, count) {
                const result = [];
                for (let i = 0; i < count; i++) {
                    var region = Core.atlas.find("ironworld-abomination-" + category + "-" + i);
                    if (!region.found()) Log.err("[IronWorld] Missing abomination @ sprite @.", category, i);
                    result.push(region);
                }
                return result;
            }
            bodies = regions("body", 11);
            limbs = regions("limbs", 6);
            legs = regions("legs", 6);
            movingTracks = [];
            for (let i = 3; i <= 4; i++) {
                var track = Core.atlas.find("ironworld-abomination-legs-" + i + "-moving");
                if (!track.found()) Log.err("[IronWorld] Missing moving track sprite @.", i);
                movingTracks.push(track);
            }
            weapons = regions(ranged ? "gun" : "jaw", ranged ? 8 : 6);
        },
        drawLegs: function (unit) {
            const index = choice(unit, 1);
            const tracks = index === 3 || index === 4;
            const region = tracks && Math.floor(unit.totalLength / 3) % 2 === 1
                ? movingTracks[index - 3] : legs[index];
            this.applyColor(unit);
            try {
                if (tracks) {
                    Draw.rect(region, unit.x, unit.y, unit.rotation - 90);
                } else {
                    for (let i = 0; i < 3; i++) {
                        var offset = (i - 1) * 2.5;
                        var swing = Math.sin(unit.totalLength / 4 + i * 0.9) * 12;
                        Draw.rect(region, unit.x + Angles.trnsx(unit.rotation, offset),
                            unit.y + Angles.trnsy(unit.rotation, offset), unit.rotation - 90 + swing);
                    }
                }
            } finally {
                Draw.reset();
            }
        },
        drawBody: function (unit) {
            this.applyColor(unit);
            Draw.rect(limbs[choice(unit, 2)], unit.x, unit.y, unit.rotation - 90);
            Draw.rect(bodies[choice(unit, 3, 11)], unit.x, unit.y, unit.rotation - 90);
            Draw.reset();
        }
    });
    type.constructor = prov(function () {
        return LegsUnit.create();
    });
    function addWeapon(index, slot) {
            function active(unit) {
                return (slot === 0 || hasSecondGun(unit)) &&
                    choice(unit, slot === 0 ? 4 : 7, ranged ? 8 : 6) === index;
            }
            const weapon = extend(Weapon, {
                update: function (unit, mount) {
                    if (!active(unit)) return;
                    if (!ranged) {
                        this.super$update(unit, mount);
                        return;
                    }
                    const position = gunPosition(unit, slot);
                    const oldX = this.x, oldY = this.y;
                    this.x = position.x;
                    this.y = position.y;
                    try {
                        this.super$update(unit, mount);
                    } finally {
                        this.x = oldX;
                        this.y = oldY;
                    }
                },
                draw: function (unit, mount) {
                    if (!active(unit)) return;
                    const position = ranged ? gunPosition(unit, slot) : {x: this.x, y: this.y};
                    type.applyColor(unit);
                    Draw.rect(weapons[index],
                        unit.x + Angles.trnsx(unit.rotation - 90, position.x, position.y),
                        unit.y + Angles.trnsy(unit.rotation - 90, position.x, position.y),
                        unit.rotation - 90 + mount.rotation);
                    Draw.reset();
                },
                drawOutline: function () {}
            });
            weapon.mirror = false;
            weapon.rotate = true;
            weapon.x = 0;
            weapon.y = 1;
            weapon.shootY = 3;
            if (ranged && (index === 2 || index === 4)) {
                weapon.shoot = new ShootAlternate(index === 2 ? 2.5 : 3);
            }
            // Per-unit offsets are applied during update, so shots must be immediate.
            weapon.shoot.firstShotDelay = 0;
            weapon.shoot.shotDelay = 0;
            weapon.shoot.shots = 1;
            weapon.reload = (ranged ? [35, 55, 22, 65, 12, 45, 28, 80] : [25, 40, 18, 38, 22, 30])[index];
            weapon.shootSound = Sounds.none;
            const speed = ranged ? [5, 4, 6, 12, 6, 4, 7, 3.5][index] : 4;
            const damage = ranged ? [26, 48, 14, 55, 9, 36, 20, 75][index] : [22, 38, 15, 42, 18, 28][index];
            if (ranged && (index === 1 || index === 7)) {
                weapon.bullet = new ArtilleryBullet(speed, damage);
                weapon.bullet.splashDamage = damage;
                weapon.bullet.splashDamageRadius = index === 1 ? 18 : 28;
            } else if (ranged && index === 5) {
                weapon.bullet = new MissileBullet(speed, damage);
            } else {
                weapon.bullet = new Bullet(speed, damage);
            }
            weapon.bullet.lifetime = ranged ? [20, 25, 15, 12, 16, 25, 17, 30][index] : [3, 3, 3, 7, 3, 4][index];
            if (ranged) {
                weapon.bullet.frontColor = Color.valueOf("b0b0b0");
                weapon.bullet.backColor = Color.valueOf("666666");
                weapon.bullet.hitColor = weapon.bullet.backColor;
            }
            if (ranged && index === 3) {
                weapon.bullet.width = 3;
                weapon.bullet.height = 15;
                weapon.bullet.status = StatusEffects.melting;
                weapon.bullet.statusDuration = 120;
                weapon.bullet.backColor = Color.valueOf("d6655d");
                weapon.bullet.hitColor = weapon.bullet.backColor;
            } else if (ranged && index === 6) {
                weapon.bullet.pierceArmor = true;
            }
            weapon.bullet.collidesAir = false;
            weapon.bullet.keepVelocity = false;
            if (!ranged) {
                weapon.bullet.width = 0;
                weapon.bullet.height = 0;
                weapon.bullet.shootEffect = Fx.none;
                weapon.bullet.smokeEffect = Fx.none;
            }
            type.weapons.add(weapon);
    }
    for (let i = 0; i < (ranged ? 8 : 6); i++) {
        addWeapon(i, 0);
        if (ranged) addWeapon(i, 1);
    }
}

createAbomination("scrap-abomination", false);
createAbomination("bolt-abomination", true);
})();
