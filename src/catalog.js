// Known ladder units, structures and upgrades. Deliberately exclude temporary entities from totals.
const pairs = (s)=>Object.fromEntries(s.trim().split(/\s+/).map((x)=>x.split('=')));
const BUILD = pairs(`
Nexus=星灵枢纽 Pylon=水晶塔 Assimilator=气矿 AssimilatorRich=富气矿 Gateway=传送门 WarpGate=折跃门 CyberneticsCore=控制芯核 Forge=锻炉 TwilightCouncil=暮光议会 TemplarArchive=圣堂武士文献馆 DarkShrine=黑暗圣坛 RoboticsFacility=机械台 RoboticsBay=机械研究所 Stargate=星门 FleetBeacon=舰队航标 PhotonCannon=光子炮 ShieldBattery=护盾充能器
CommandCenter=指挥中心 SupplyDepot=补给站 Refinery=精炼厂 RefineryRich=富气精炼厂 Barracks=兵营 BarracksReactor=兵营反应堆 BarracksTechLab=兵营科技实验室 EngineeringBay=工程站 Bunker=地堡 SensorTower=感应塔 MissileTurret=导弹塔 Factory=重工厂 FactoryReactor=重工厂反应堆 FactoryTechLab=重工厂科技实验室 Starport=星港 StarportReactor=星港反应堆 StarportTechLab=星港科技实验室 Armory=军械库 FusionCore=聚变芯体 GhostAcademy=幽灵军校 OrbitalCommand=轨道指挥部 PlanetaryFortress=行星要塞 Reactor=反应堆 TechLab=科技实验室 
Hatchery=孵化场 Lair=虫穴 Hive=主巢 SpawningPool=孵化池 Extractor=萃取房 ExtractorRich=富气萃取房 EvolutionChamber=进化腔 RoachWarren=蟑螂温室 BanelingNest=爆虫巢 HydraliskDen=刺蛇巢 LurkerDenMP=潜伏者巢 SporeCrawler=孢子爬虫 SpineCrawler=脊针爬虫 InfestationPit=感染深渊 Spire=尖塔 GreaterSpire=巨型尖塔 NydusNetwork=坑道网络 NydusCanal=坑道虫 UltraliskCavern=雷兽窟
`);
const UNIT = pairs(`
Probe=探机 SCV=工程兵 Drone=工蜂
Zealot=狂热者 Stalker=追猎者 Sentry=哨兵 Adept=使徒 HighTemplar=高阶圣堂武士 DarkTemplar=黑暗圣堂武士 Archon=执政官 Immortal=不朽者 Observer=观察者 WarpPrism=折跃棱镜 Colossus=巨像 Disruptor=干扰者 Phoenix=凤凰战机 VoidRay=虚空辉光舰 Oracle=先知 Tempest=风暴战舰 Carrier=航母 Mothership=母舰
Marine=陆战队员 Marauder=劫掠者 Reaper=死神 Ghost=幽灵 Hellion=火车 HellionTank=恶蝠 WidowMine=寡妇雷 SiegeTank=攻城坦克 Cyclone=飓风 Thor=雷神 VikingFighter=维京战机 Medivac=医疗运输机 Liberator=解放者 Raven=渡鸦 Banshee=女妖 Battlecruiser=战列巡航舰
Overlord=王虫 Overseer=监察王虫 OverlordTransport=运输王虫 Queen=虫后 Zergling=跳虫 Baneling=爆虫 Roach=蟑螂 Ravager=破坏者 Hydralisk=刺蛇 LurkerMP=潜伏者 Infestor=感染虫 SwarmHostMP=虫群宿主 Ultralisk=雷兽 Mutalisk=异龙 Corruptor=腐化者 BroodLord=巢虫领主 Viper=飞蛇
`);
const BY = {
    ...UNIT,
    ...BUILD,
    Interceptor: '拦截机',
    Broodling: '巢虫',
    LocustMP: '蝗虫',
    AutoTurret: '自动炮台',
    KD8Charge: '死神炸弹',
    DisruptorPhased: '净化新星'
};
const ALIAS = pairs(`ObserverSiegeMode=Observer WarpPrismPhasing=WarpPrism ThorAP=Thor SiegeTankSieged=SiegeTank LiberatorAG=Liberator VikingAssault=VikingFighter WidowMineBurrowed=WidowMine SupplyDepotLowered=SupplyDepot DroneBurrowed=Drone LurkerMPBurrowed=LurkerMP LurkerBurrowedMP=LurkerMP Lurker=LurkerMP SwarmHostBurrowedMP=SwarmHostMP BroodLordCocoon=Skip`);

function norm(u) {
    if (!u) return '';
    return Object.hasOwn(ALIAS, u) ? ALIAS[u] : u.replace(/Burrowed$|Flying$|Uprooted$/, '');
}
const TECH = pairs(`WarpGateResearch=折跃门研究 BlinkTech=追猎者闪现 Charge=狂热者冲锋 AdeptPiercingAttack=使徒攻速 PsiStormTech=灵能风暴 ExtendedThermalLance=巨像射程 DarkTemplarBlinkUpgrade=黑暗圣堂武士闪现 VoidRaySpeedUpgrade=虚空辉光舰提速 GraviticDrive=折跃棱镜提速 ObserverGraviticBooster=观察者提速 GraviticBooster=观察者提速 PhoenixRangeUpgrade=凤凰射程 TempestGroundAttackUpgrade=风暴战舰对地强化 AnionPulseCrystals=凤凰射程 
Stimpack=兴奋剂 ShieldWall=战斗盾牌 PunisherGrenades=震撼弹 BansheeCloak=女妖隐形 HighCapacityBarrels=火车蓝火 SmartServos=智能伺服系统 CycloneLockOnDamageUpgrade=飓风锁定强化 DrillingClaws=寡妇雷钻地爪 BattlecruiserEnableSpecializations=战列巡航舰技能 
zerglingmovementspeed=跳虫提速 zerglingattackspeed=跳虫攻速 Burrow=潜地 overlordspeed=王虫提速 GlialReconstitution=蟑螂提速 TunnelingClaws=蟑螂掘地爪 EvolveGroovedSpines=刺蛇射程 EvolveMuscularAugments=刺蛇提速 CentrificalHooks=爆虫提速`);
const grades = pairs(`ProtossGroundWeapons=地面武器 ProtossGroundArmors=地面护甲 ProtossAirWeapons=空军武器 ProtossAirArmors=空军护甲 ProtossShields=护盾 TerranInfantryWeapons=步兵武器 TerranInfantryArmors=步兵护甲 TerranVehicleWeapons=载具武器 TerranShipWeapons=舰船武器 TerranVehicleAndShipArmors=载具与舰船护甲 ZergGroundArmors=地面甲壳 ZergMeleeWeapons=近战武器 ZergMissileWeapons=远程武器 ZergFlyerWeapons=飞行武器 ZergFlyerArmors=飞行甲壳`);

function techName(u) {
    if (Object.hasOwn(TECH, u)) return TECH[u];
    const m = u.match(/^(.*)Level([123])$/);
    if (m && Object.hasOwn(grades, m[1])) return grades[m[1]] + ' ' + m[2] + ' 级';
    return null;
}
const worker = (u)=>[
        'Probe',
        'SCV',
        'Drone'
    ].includes(u);
const isBuild = (u)=>Object.hasOwn(BUILD, u), isUnit = (u)=>Object.hasOwn(UNIT, u);
const base = (u)=>[
        'Nexus',
        'Hatchery',
        'CommandCenter'
    ].includes(u);
