(function () {
const Events = Packages.arc.Events;
const WorldLoadEvent = Packages.mindustry.game.EventType.WorldLoadEvent;
const Vars = Packages.mindustry.Vars;
const Team = Packages.mindustry.game.Team;

Events.on(WorldLoadEvent, function () {
    if (!Vars.state.isCampaign() || Vars.state.getPlanet().name !== "ironworld-IronWorld") return;

    for (let i = 0; i < Team.all.length; i++) {
        const team = Team.all[i];
        if (team === Team.derelict || !team.isAI()) continue;

        const rules = team.rules();
        rules.infiniteResources = false;
        if (typeof rules.fillItems !== "undefined") rules.fillItems = false;
        rules.buildAi = teamHasCageGuardCore(team);
    }
});

function teamHasCageGuardCore(team) {
    const cores = team.cores();
    for (let i = 0; i < cores.size; i++) {
        const unitType = cores.get(i).block.unitType;
        if (unitType != null && unitType.name === "ironworld-cage-guard") return true;
    }
    return false;
}
})();
