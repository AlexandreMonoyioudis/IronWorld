(function () {
const Events = Packages.arc.Events;
const ContentInitEvent = Packages.mindustry.game.EventType.ContentInitEvent;
const ContentType = Packages.mindustry.ctype.ContentType;
const BuilderAI = Packages.mindustry.ai.types.BuilderAI;
const Log = Packages.arc.util.Log;
const Time = Packages.arc.util.Time;
const Units = Packages.mindustry.entities.Units;
const ConstructBuild = Packages.mindustry.world.blocks.ConstructBlock.ConstructBuild;
const Build = Packages.mindustry.world.Build;
const Vars = Packages.mindustry.Vars;

const cageGuardBuildRadius = 60 * Vars.tilesize;
const cageGuardPursuitRadius = 30 * Vars.tilesize;

function createCageGuardBuilderAI() {
    let lastPlan = null;
    let cooldown = 0;
    return extend(BuilderAI, {
        findTarget: function (x, y, range, air, ground) {
            return Units.closestTarget(this.unit.team, x, y, range,
                boolf(function (target) {
                    return target.checkTarget(air, ground);
                }),
                boolf(function () {
                    return false;
                }));
        },
        useFallback: function () {
            return false;
        },
        shouldShoot: function () {
            return !this.unit.activelyBuilding() && this.unit.type.canAttack;
        },
        updateMovement: function () {
            const unit = this.unit;
            const core = unit.closestCore();
            const bullet = unit.type.weapons.size > 0 ? unit.type.weapons.first().bullet : null;
            let enemy = null;
            if (bullet != null && core != null && unit.within(core.x, core.y, cageGuardPursuitRadius)) {
                enemy = Units.closestTarget(unit.team, unit.x, unit.y, this.fleeRange,
                    boolf(function (target) {
                        return target.within(core.x, core.y, cageGuardPursuitRadius) &&
                            target.checkTarget(bullet.collidesAir, bullet.collidesGround);
                    }),
                    boolf(function () {
                        return false;
                    }));
            }
            if (enemy != null) {
                unit.updateBuilding = false;
                this.following = null;
                this.assistFollowing = null;
                unit.lookAt(enemy);
                this.moveTo(enemy, unit.type.range * 0.8, 20);
                return;
            }

            let currentPlan = unit.buildPlan();
            if (lastPlan != null &&
                (currentPlan == null || currentPlan.x !== lastPlan.x || currentPlan.y !== lastPlan.y)) {
                const tile = lastPlan.tile();
                if (tile != null && tile.block().equals(lastPlan.block) && tile.team().equals(this.unit.team)) {
                    cooldown = 5 * Time.toSeconds;
                    lastPlan = null;
                    unit.updateBuilding = false;
                    return;
                }
            }
            lastPlan = null;

            if (cooldown > 0) {
                cooldown = Math.max(0, cooldown - Time.delta);
                if (cooldown > 0) {
                    unit.updateBuilding = false;
                    return;
                }
            }

            if (currentPlan != null &&
                !unit.within(currentPlan.x * Vars.tilesize, currentPlan.y * Vars.tilesize, cageGuardBuildRadius)) {
                unit.clearBuilding();
                unit.vel.setZero();
                currentPlan = null;
            }

            if (currentPlan == null) {
                const plans = unit.team.data().plans;
                for (let i = 0; i < plans.size; i++) {
                    const plan = plans.get(i);
                    if (!unit.within(plan.x * Vars.tilesize, plan.y * Vars.tilesize, cageGuardBuildRadius)) continue;

                    const buildPlan = new Packages.mindustry.entities.units.BuildPlan(
                        plan.x, plan.y, plan.rotation, plan.block, plan.config
                    );
                    if (buildPlan.placeable(unit.team)) {
                        unit.addBuild(buildPlan);
                        break;
                    }
                }
                currentPlan = unit.buildPlan();
            }

            this.onlyAssist = true;
            this.following = null;
            this.assistFollowing = null;
            if (currentPlan != null && unit.type.buildRange < 20) {
                const tile = currentPlan.tile();
                const constructing = tile != null && tile.build instanceof ConstructBuild &&
                    (currentPlan.breaking || tile.build.current.equals(currentPlan.block));
                const valid = tile != null && (constructing || (currentPlan.breaking
                    ? Build.validBreak(unit.team, currentPlan.x, currentPlan.y)
                    : Build.validPlaceIgnoreUnits(
                        currentPlan.block, unit.team, currentPlan.x, currentPlan.y, currentPlan.rotation, true, true
                    )));
                if (!valid) {
                    unit.clearBuilding();
                    unit.updateBuilding = false;
                } else {
                    unit.updateBuilding = true;
                    if (!unit.within(currentPlan, unit.type.buildRange * 0.5)) {
                        this.moveTo(currentPlan, unit.type.buildRange * 0.25, 5);
                    }
                }
            } else {
                const previousBuildRadius = BuilderAI.buildRadius;
                BuilderAI.buildRadius = Math.min(previousBuildRadius, Math.max(1, unit.type.buildRange - unit.type.hitSize * 2));
                try {
                    this.super$updateMovement();
                } finally {
                    BuilderAI.buildRadius = previousBuildRadius;
                }
            }

            currentPlan = unit.buildPlan();
            this.following = null;
            this.assistFollowing = null;
            if (currentPlan != null &&
                !unit.within(currentPlan.x * Vars.tilesize, currentPlan.y * Vars.tilesize, cageGuardBuildRadius)) {
                unit.clearBuilding();
                unit.vel.setZero();
                unit.updateBuilding = false;
                currentPlan = null;
            }
            lastPlan = this.unit.buildPlan();
        }
    });
}

Events.on(ContentInitEvent, function () {
    ["cage-guard", "brood-keeper"].forEach(function (name) {
        const type = Vars.content.getByName(ContentType.unit, "ironworld-" + name);
        if (type == null) {
            Log.err("[IronWorld] Could not find " + name + " to configure its builder AI.");
        } else {
            const defaultController = type.controller;
            type.controller = function (unit) {
                return unit.team.isAI() ? createCageGuardBuilderAI() : defaultController.get(unit);
            };
        }
    });
});
})();
