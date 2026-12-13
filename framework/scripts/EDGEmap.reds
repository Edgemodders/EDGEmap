// EDGEmap's map framework, the script half: the hub's Maps list and what a map made with EDGEmap
// needs on the game's map screen (its districts, gangs and markers, where it opens, and travel).
//
// This file is the same for every map. A map adds itself with a small script of its own, written
// by EDGEmap's Add to Project, which hands one EDGEmapDef to EDGEmapSystem.Add as a game starts.
//
// Needs Codeware (a widget reference made from a widget, for the hub's panel) and TweakXL (each
// map's camera settings).
//
// Every wrap below acts only on a map's own screen: a copy of the game's map screen whose root
// widget carries the map's name. Night City's own map is left as it is, but for two things a
// second city in the same world needs: where it opens when V stands in another city, and the way
// back to Night City from one.
//
// Never ask one of the game's own pins for its script data to tell them apart: GetScriptData
// crashes the game on pins that were not made from a MappinData (seen 2026-11-28).

module EDGEmap

public class EDGEmapGang extends IScriptable {
  public let name: String;
  public let atlas: ResRef;
  // A part of the map's icon atlas, or None for a gang with no picture.
  public let icon: CName;
}

public class EDGEmapDistrict extends IScriptable {
  // The engine's district list is fixed, so each of a map's districts borrows one of Night City's
  // main districts for the engine's own hover test and outline (the map's entity ties it to the
  // district's area).
  public let slot: gamedataDistrict;
  public let name: String;
  public let icon: CName;
  public let gangs: array<ref<EDGEmapGang>>;
}

public class EDGEmapPin extends IScriptable {
  // A name of gamedataMappinVariant, kept as text: a wrong name then costs one marker, where a
  // wrong name in code would stop every script in the game from compiling.
  public let variant: String;
  // In the map's own coordinates, metres from its origin.
  public let x: Float;
  public let y: Float;
  public let z: Float;
  public let title: String;
  public let text: String;
}

public class EDGEmapDef extends IScriptable {
  public let id: String;
  // What the hub's Maps list shows.
  public let name: String;
  // The root widget of the map's screen, which tells its screen from any other.
  public let root: CName;
  // The entry of the game's menu list that opens the screen.
  public let menu: CName;
  public let atlas: ResRef;
  // Where the map's own origin sits in the game world. The map's model is drawn there too.
  public let originX: Float;
  public let originY: Float;
  public let originZ: Float;
  // The ground the map covers, in its own coordinates.
  public let minX: Float;
  public let minY: Float;
  public let maxX: Float;
  public let maxY: Float;
  // Where the map opens when V is somewhere else, in its own coordinates.
  public let openX: Float;
  public let openY: Float;
  public let openZ: Float;
  // True when V can stand in the place the map shows: V's marker shows on it while V is there,
  // and a click on one of its fast travel markers takes V to it.
  public let travel: Bool;
  // Set when the ground V stands on is spawned by a mod while the game runs: the tag that mod
  // gives it in Codeware's dynamic entity system. Travel in then waits for it. None: no check.
  public let groundTag: CName;
  public let pins: array<ref<EDGEmapPin>>;
  public let districts: array<ref<EDGEmapDistrict>>;

  public final func InWorld(x: Float, y: Float, z: Float) -> Vector4 {
    return Vector4(this.originX + x, this.originY + y, this.originZ + z, 1.0);
  }

  // True for a world position on the ground the map covers.
  public final func IsInside(p: Vector4) -> Bool {
    let x = p.X - this.originX;
    let y = p.Y - this.originY;
    return x >= this.minX && x <= this.maxX && y >= this.minY && y <= this.maxY;
  }

  public final func District(slot: gamedataDistrict) -> ref<EDGEmapDistrict> {
    let i = 0;
    while i < ArraySize(this.districts) {
      if Equals(this.districts[i].slot, slot) {
        return this.districts[i];
      };
      i += 1;
    };
    return null;
  }
}

public class EDGEmapSystem extends ScriptableSystem {
  private let m_maps: array<ref<EDGEmapDef>>;
  // The markers registered while a map's screen is open: their ids, titles and texts.
  private let m_pinIds: array<Uint64>;
  private let m_pinTitles: array<String>;
  private let m_pinTexts: array<String>;

  public static func Get() -> ref<EDGEmapSystem> {
    return GameInstance.GetScriptableSystemsContainer(GetGameInstance()).Get(n"EDGEmap.EDGEmapSystem") as EDGEmapSystem;
  }

  // Each map's script calls this as the player enters the game. A map already in the list (by
  // its id) is replaced, so a second call changes nothing.
  public final func Add(map: ref<EDGEmapDef>) -> Void {
    if !IsDefined(map) {
      return;
    };
    let i = 0;
    while i < ArraySize(this.m_maps) {
      if Equals(this.m_maps[i].id, map.id) {
        this.m_maps[i] = map;
        return;
      };
      i += 1;
    };
    ArrayPush(this.m_maps, map);
  }

  public final func Maps() -> array<ref<EDGEmapDef>> {
    return this.m_maps;
  }

  // The map whose screen a widget is on (the screen's root, or anything under it), or null.
  public final func MapOf(widget: wref<inkWidget>) -> ref<EDGEmapDef> {
    let maps = this.Maps();
    if ArraySize(maps) == 0 {
      return null;
    };
    let at: wref<inkWidget> = widget;
    let steps = 0;
    while IsDefined(at) && steps < 32 {
      let name = at.GetName();
      let i = 0;
      while i < ArraySize(maps) {
        if Equals(name, maps[i].root) {
          return maps[i];
        };
        i += 1;
      };
      at = at.GetParentWidget();
      steps += 1;
    };
    return null;
  }

  // The map of the place V can stand in that holds a world position, or null.
  public final func MapAt(p: Vector4) -> ref<EDGEmapDef> {
    let maps = this.Maps();
    let i = 0;
    while i < ArraySize(maps) {
      if maps[i].travel && maps[i].IsInside(p) {
        return maps[i];
      };
      i += 1;
    };
    return null;
  }

  public final func AddPin(id: NewMappinID, title: String, text: String) -> Void {
    ArrayPush(this.m_pinIds, id.value);
    ArrayPush(this.m_pinTitles, title);
    ArrayPush(this.m_pinTexts, text);
  }

  public final func ClearPins() -> Void {
    ArrayClear(this.m_pinIds);
    ArrayClear(this.m_pinTitles);
    ArrayClear(this.m_pinTexts);
  }

  // The pin's place in the list, or -1 when it is not one of a map's own.
  public final func PinIndex(id: NewMappinID) -> Int32 {
    let i = 0;
    while i < ArraySize(this.m_pinIds) {
      if this.m_pinIds[i] == id.value {
        return i;
      };
      i += 1;
    };
    return -1;
  }

  public final func PinTitle(index: Int32) -> String {
    return this.m_pinTitles[index];
  }

  public final func PinText(index: Int32) -> String {
    return this.m_pinTexts[index];
  }
}

// ---------- the hub: MAP becomes MAPS, with a list ----------

public abstract class EDGEmapHub {
  // Menu ids of the list's buttons: Night City's, then one per map.
  public static func NightCity() -> Int32 {
    return 9100;
  }

  public static func HasMaps() -> Bool {
    let sys = EDGEmapSystem.Get();
    if !IsDefined(sys) {
      return false;
    };
    let maps = sys.Maps();
    return ArraySize(maps) > 0;
  }
}

@addField(MenuHubGameController)
public let edgemapPanel: wref<inkCanvas>;

// MAP becomes MAPS in the menu data, so the hub's cell and the tab bar inside the menus both say it.
@wrapMethod(MenuHubLogicController)
public final func SetMenusData(menuData: ref<MenuDataBuilder>, perkPoints: Int32, attrPoints: Int32) -> Void {
  if EDGEmapHub.HasMaps() {
    let i = 0;
    while i < ArraySize(menuData.m_data) {
      if menuData.m_data[i].identifier == EnumInt(HubMenuItems.Map) {
        let data = menuData.m_data[i];
        data.label = "Maps";
        menuData.m_data[i] = data;
      };
      i += 1;
    };
  };
  wrappedMethod(menuData, perkPoints, attrPoints);
}

@wrapMethod(MenuHubGameController)
protected cb func OnInitialize() -> Bool {
  let result = wrappedMethod();
  this.EDGEmapAddPanel();
  return result;
}

// The Maps panel: a sibling of Inventory's panel with the same layout, under the Map cell, with
// buttons spawned from the hub's own menu_button template (the one Backpack and Crafting use).
// NIGHT CITY sits above the cell, the maps below it.
@addMethod(MenuHubGameController)
private final func EDGEmapAddPanel() -> Void {
  if IsDefined(this.edgemapPanel) || !IsDefined(this.m_menuCtrl) || !EDGEmapHub.HasMaps() {
    return;
  };
  let parent = inkWidgetRef.Get(this.m_menuCtrl.m_panelInventory).GetParentWidget() as inkCompoundWidget;
  let mapItem = inkWidgetRef.GetController(this.m_menuCtrl.m_btnMap) as MenuItemController;
  if !IsDefined(parent) || !IsDefined(mapItem) {
    return;
  };
  let maps = EDGEmapSystem.Get().Maps();
  let panel = new inkCanvas();
  panel.SetName(n"panel_edgemap");
  panel.SetAnchor(inkEAnchor.TopLeft);
  panel.SetAnchorPoint(0.0, 0.0);
  panel.SetHAlign(inkEHorizontalAlign.Fill);
  panel.SetVAlign(inkEVerticalAlign.Fill);
  panel.SetMargin(970.0, -170.0, 0.0, 0.0);
  panel.SetSize(505.0, 800.0 + 170.0 * Cast<Float>(ArraySize(maps)));
  panel.SetInteractive(true);
  panel.SetChildOrder(inkEChildOrder.Backward);
  panel.Reparent(parent);
  this.edgemapPanel = panel;

  let mapData = mapItem.m_menuData;
  this.EDGEmapAddButton(panel, EDGEmapHub.NightCity(), n"edgemap_night_city", "Night City", n"None", 0.0, mapData.disabled);
  let i = 0;
  while i < ArraySize(maps) {
    this.EDGEmapAddButton(panel, EDGEmapHub.NightCity() + 1 + i, StringToName("edgemap_" + maps[i].id), maps[i].name, maps[i].menu, 340.0 + 170.0 * Cast<Float>(i), false);
    i += 1;
  };
  mapItem.SetHoverPanel(inkWidgetRef.Create(panel));
}

@addMethod(MenuHubGameController)
private final func EDGEmapAddButton(panel: ref<inkCanvas>, id: Int32, widgetName: CName, label: String, menu: CName, top: Float, disabled: Bool) -> Void {
  let widget = this.SpawnFromLocal(panel, n"menu_button");
  if !IsDefined(widget) {
    return;
  };
  widget.SetName(widgetName);
  widget.SetMargin(0.0, top, 0.0, 0.0);
  let item = widget.GetController() as MenuItemController;
  if !IsDefined(item) {
    return;
  };
  // A child of Map (parentIdentifier), so the hub does not dim it as it dims other main cells.
  let data: MenuData;
  data.identifier = id;
  data.parentIdentifier = EnumInt(HubMenuItems.Map);
  data.label = label;
  data.icon = n"ico_map";
  // A map's button goes on as any hub button: its menu data names the map's screen.
  data.fullscreenName = menu;
  data.disabled = disabled;
  item.Init(data);
}

// A click on NIGHT CITY asks for the game's own world map by name.
@wrapMethod(MenuHubLogicController)
protected cb func OnSelectByCursor(evt: ref<SelectMenuRequest>) -> Bool {
  let item = evt.m_eventData;
  if IsDefined(item) && item.m_menuData.identifier == EDGEmapHub.NightCity() && EDGEmapHub.HasMaps() {
    this.SelectMenuExternally(n"world_map");
    return true;
  };
  return wrappedMethod(evt);
}

// ---------- districts and gangs ----------

// The location bar: the map's own name and icon for the district under the cursor, with no Night
// City subdistrict, and the district's own gangs.
@wrapMethod(WorldMapMenuGameController)
protected cb func OnUpdateHoveredDistricts(district: gamedataDistrict, subdistrict: gamedataDistrict) -> Bool {
  let result = wrappedMethod(district, subdistrict);
  let map = EDGEmapSystem.Get().MapOf(this.GetRootWidget());
  if IsDefined(map) {
    let d = map.District(district);
    let known = IsDefined(d);
    inkTextRef.SetText(this.m_districtNameText, known ? d.name : "");
    inkWidgetRef.SetVisible(this.m_districtNameText, known);
    let hasIcon = known && NotEquals(d.icon, n"None");
    if hasIcon {
      inkImageRef.SetAtlasResource(this.m_districtIconImage, map.atlas);
      inkImageRef.SetTexturePart(this.m_districtIconImage, d.icon);
    };
    inkWidgetRef.SetVisible(this.m_districtIconImageContainer, hasIcon);
    inkWidgetRef.SetVisible(this.m_subdistrictNameText, false);
    // The game has just asked for the borrowed district's own gang rows: those are dropped, and
    // the map's own are spawned from the same template.
    this.ClearAllAsyncSpawnRequests();
    inkCompoundRef.RemoveAllChildren(this.m_gangsList);
    let gangs = known ? ArraySize(d.gangs) : 0;
    inkWidgetRef.SetVisible(this.m_gangsInfoContainer, gangs > 0);
    let i = 0;
    while i < gangs {
      let request = this.AsyncSpawnFromLocal(inkWidgetRef.Get(this.m_gangsList), n"GangListItem", this, n"OnEDGEmapGangSpawned", d.gangs[i]);
      ArrayPush(this.m_gangsAsyncSpawnRequests, request);
      i += 1;
    };
  };
  return result;
}

@addMethod(WorldMapMenuGameController)
protected cb func OnEDGEmapGangSpawned(gangWidget: ref<inkWidget>, userData: ref<IScriptable>) -> Bool {
  let gang = userData as EDGEmapGang;
  let row = gangWidget.GetController() as WorldMapGangItemController;
  if IsDefined(gang) && IsDefined(row) {
    row.EDGEmapSet(gang);
  };
}

@addMethod(WorldMapGangItemController)
public final func EDGEmapSet(gang: ref<EDGEmapGang>) -> Void {
  inkTextRef.SetText(this.m_factionNameText, gang.name);
  if NotEquals(gang.icon, n"None") {
    inkImageRef.SetAtlasResource(this.m_factionIconImage, gang.atlas);
    inkImageRef.SetTexturePart(this.m_factionIconImage, gang.icon);
    inkWidgetRef.SetVisible(this.m_factionIconImage, true);
  } else {
    inkWidgetRef.SetVisible(this.m_factionIconImage, false);
  };
}

// A district's outline on the map: the map's own icon at its centre, in place of Night City's.
@wrapMethod(WorldMapDistrictLogicController)
protected cb func OnInitDistrict() -> Bool {
  let result = wrappedMethod();
  let map = EDGEmapSystem.Get().MapOf(this.GetRootWidget());
  if IsDefined(map) {
    let d = map.District(this.type);
    if IsDefined(d) && NotEquals(d.icon, n"None") {
      inkImageRef.SetAtlasResource(this.iconWidget, map.atlas);
      inkImageRef.SetTexturePart(this.iconWidget, d.icon);
      inkWidgetRef.SetVisible(this.iconWidget, true);
    } else {
      inkWidgetRef.SetVisible(this.iconWidget, false);
    };
  };
  return result;
}

// ---------- markers ----------
//
// A map's markers are real game map pins, registered at the map's place in the world while its
// screen is open and removed when it closes, so they never show in the world, on the minimap or
// on another map. On a map's own screen every other pin is hidden.

@addField(WorldMapMenuGameController)
private let edgemapPinIds: array<NewMappinID>;

@addField(WorldMapMenuGameController)
private let edgemapTravelling: Bool;

// The message shown when a map's ground is not in the world: kept, or the game closes it.
@addField(WorldMapMenuGameController)
private let edgemapNotice: ref<inkGameNotificationToken>;

@wrapMethod(WorldMapMenuGameController)
protected cb func OnInitialize() -> Bool {
  let result = wrappedMethod();
  let sys = EDGEmapSystem.Get();
  let map = sys.MapOf(this.GetRootWidget());
  if IsDefined(map) && IsDefined(this.m_mappinSystem) {
    let i = 0;
    while i < ArraySize(map.pins) {
      let pin = map.pins[i];
      let value = EnumValueFromString("gamedataMappinVariant", pin.variant);
      if value >= 0l {
        let data: MappinData;
        data.mappinType = t"Mappins.DefaultStaticMappin";
        data.variant = IntEnum<gamedataMappinVariant>(Cast<Int32>(value));
        data.active = true;
        data.visibleThroughWalls = true;
        let id = this.m_mappinSystem.RegisterMappin(data, map.InWorld(pin.x, pin.y, pin.z));
        ArrayPush(this.edgemapPinIds, id);
        sys.AddPin(id, pin.title, pin.text);
      };
      i += 1;
    };
  };
  return result;
}

@wrapMethod(WorldMapMenuGameController)
protected cb func OnUninitialize() -> Bool {
  if ArraySize(this.edgemapPinIds) > 0 {
    if IsDefined(this.m_mappinSystem) {
      for id in this.edgemapPinIds {
        this.m_mappinSystem.UnregisterMappin(id);
      };
    };
    ArrayClear(this.edgemapPinIds);
    let sys = EDGEmapSystem.Get();
    if IsDefined(sys) {
      sys.ClearPins();
    };
  };
  return wrappedMethod();
}

@wrapMethod(BaseWorldMapMappinController)
protected func UpdateVisibility() -> Void {
  wrappedMethod();
  let sys = EDGEmapSystem.Get();
  let map = sys.MapOf(this.GetRootWidget());
  if !IsDefined(map) {
    return;
  };
  // V's own marker shows on a map only while V stands in the place it shows: the map's model is
  // drawn at that place in the world, so the marker is then at the right spot. With V elsewhere
  // the game pins the marker to the screen's edge (seen 2026-11-28), so it is hidden.
  if IsDefined(this as WorldMapPlayerMappinController) {
    let v = GetPlayer(GetGameInstance());
    if !map.travel || !IsDefined(v) || !map.IsInside(v.GetWorldPosition()) {
      this.GetRootWidget().SetVisible(false);
    };
    return;
  };
  let ours = IsDefined(this.m_mappin) && sys.PinIndex(this.m_mappin.GetNewMappinID()) >= 0;
  if !ours {
    this.GetRootWidget().SetVisible(false);
  };
}

@addMethod(BaseWorldMapMappinController)
public final func EDGEmapHiddenHere() -> Bool {
  let sys = EDGEmapSystem.Get();
  if !IsDefined(sys.MapOf(this.GetRootWidget())) || IsDefined(this as WorldMapPlayerMappinController) {
    return false;
  };
  if !IsDefined(this.m_mappin) {
    return true;
  };
  return sys.PinIndex(this.m_mappin.GetNewMappinID()) < 0;
}

// A hidden pin must not answer the cursor either: Night City's tooltips showed over another map
// where its unseen pins lay (seen 2026-11-28).
@wrapMethod(BaseWorldMapMappinController)
public func CanSelectMappin() -> Bool {
  if this.EDGEmapHiddenHere() {
    return false;
  };
  return wrappedMethod();
}

// A marker's tooltip: its own name and description.
@wrapMethod(WorldMapTooltipController)
public func SetData(const data: script_ref<WorldMapTooltipData>, menu: ref<WorldMapMenuGameController>) -> Void {
  wrappedMethod(data, menu);
  if IsDefined(Deref(data).mappin) {
    let sys = EDGEmapSystem.Get();
    if IsDefined(sys) {
      let index = sys.PinIndex(Deref(data).mappin.GetNewMappinID());
      if index >= 0 {
        inkTextRef.SetText(this.m_titleText, sys.PinTitle(index));
        let text = sys.PinText(index);
        inkTextRef.SetText(this.m_descText, text);
        inkWidgetRef.SetVisible(this.m_descText, NotEquals(text, ""));
      };
    };
  };
}

// ---------- where a map opens ----------

// The game opens its map on V's place held inside the map's bounds, which is wrong with two
// cities in one world (seen 2026-11-29): a map opened off its edge nearest to V. So a focus is
// set here, through the game's own way of opening the map on a place (a move asked for in
// OnEntityAttached itself came too early): V's place when V is in the city the map shows, else
// the map's own opening place.
@wrapMethod(WorldMapMenuGameController)
protected cb func OnEntityAttached() -> Bool {
  let sys = EDGEmapSystem.Get();
  let map = sys.MapOf(this.GetRootWidget());
  let here: ref<EDGEmapDef>;
  if IsDefined(this.m_player) {
    here = sys.MapAt(this.m_player.GetWorldPosition());
  };
  let to: Vector4;
  let set = false;
  if IsDefined(map) {
    // A map's own screen always opens on the map: a focus the game was given (a pin of Night
    // City's, asked for from the journal) has no place on it.
    to = here == map ? this.m_player.GetWorldPosition() : map.InWorld(map.openX, map.openY, map.openZ);
    set = true;
  } else {
    if IsDefined(here) && !IsDefined(this.m_initMappinFocus) {
      // Night City's own map with V in another city: Night City's middle, near Corpo Plaza.
      to = Vector4(-1300.0, 300.0, 0.0, 1.0);
      set = true;
    };
  };
  if set {
    let focus = new MapMenuUserData();
    focus.m_moveTo = Vector3(to.X, to.Y, to.Z);
    focus.m_isTracked = false;
    this.m_initMappinFocus = focus;
  };
  return wrappedMethod();
}

// The opening's zoom: with V elsewhere, a map opens zoomed out, after the game's own move to the
// focus. Zoom levels count from the farthest (0, districts) to the nearest (5).
@wrapMethod(WorldMapMenuGameController)
protected cb func OnMapNavigationDelay(evt: ref<MapNavigationDelay>) -> Bool {
  let result = wrappedMethod(evt);
  let sys = EDGEmapSystem.Get();
  let map = sys.MapOf(this.GetRootWidget());
  if IsDefined(map) {
    let here: ref<EDGEmapDef>;
    if IsDefined(this.m_player) {
      here = sys.MapAt(this.m_player.GetWorldPosition());
    };
    if here != map {
      this.GetEntityPreview().JumpToZoomLevel(1);
    };
  };
  return result;
}

// ---------- travel, for a map of a place V can stand in ----------

// Fast travel in: on such a map's screen, a click on one of its fast travel markers takes V to it
// and closes the map. A plain teleport, with no loading screen: the ground there must exist, or V
// falls and the game puts V back. So a map whose ground a mod spawns names its tag, and without
// anything of that tag in the world the click shows a message and V stays.
@addMethod(WorldMapMenuGameController)
private final func EDGEmapTryTravel(map: ref<EDGEmapDef>) -> Bool {
  if !map.travel || this.edgemapTravelling || !IsDefined(this.selectedMappin) || !IsDefined(this.m_player) {
    return false;
  };
  let pin = this.selectedMappin.GetMappin();
  if !IsDefined(pin) || EDGEmapSystem.Get().PinIndex(pin.GetNewMappinID()) < 0 {
    return false;
  };
  if NotEquals(this.selectedMappin.GetMappinVariant(), gamedataMappinVariant.FastTravelVariant) {
    return false;
  };
  if NotEquals(map.groundTag, n"None") && !GameInstance.GetDynamicEntitySystem().IsPopulated(map.groundTag) {
    this.edgemapNotice = GenericMessageNotification.Show(this, map.name, "This place is not in the world yet, so there is nothing to stand on. It is placed a few seconds after a save loads, by the map's own mod: check that the mod and what it needs are installed and switched on.");
    this.edgemapNotice.RegisterListener(this, n"OnEDGEmapNoticeClosed");
    this.m_audioSystem.Play(n"ui_menu_item_crafting_failed");
    return true;
  };
  this.edgemapTravelling = true;
  let to = pin.GetWorldPosition();
  let rotation: EulerAngles;
  GameInstance.GetTeleportationFacility(this.m_player.GetGame()).Teleport(this.m_player, Vector4(to.X, to.Y, to.Z + 1.5, 1.0), rotation);
  this.m_audioSystem.Play(n"ui_menu_item_crafting_done");
  this.m_menuEventDispatcher.SpawnEvent(n"OnEDGEmapLeaveHub");
  return true;
}

// The message closed: the map takes its cursor back. The message has a cursor of its own, and the
// press that closes it reaches the map too, so without this the map was left with no cursor and
// would not move until another screen was opened and closed (seen 2026-12-13).
@addMethod(WorldMapMenuGameController)
protected cb func OnEDGEmapNoticeClosed(data: ref<inkGameNotificationData>) -> Bool {
  this.edgemapNotice = null;
  this.SetMousePanEnabled(false);
  this.SetCursorContext(n"Default");
  this.m_isPanning = false;
  let evt = new inkMenuLayer_SetCursorType();
  evt.Init(n"world_map");
  this.QueueEvent(evt);
}

// Leaving the menus from a screen inside the hub, in one step. The game's own close answers from
// such a screen by opening the hub again, and only a second close leaves (seen 2026-11-29). This
// closes the screen and the hub under it, then leaves as the game does from the hub itself.
@addMethod(MenuScenario_HubMenu)
protected cb func OnEDGEmapLeaveHub() -> Bool {
  if NotEquals(this.m_currMenuName, this.GetMenuName()) {
    this.CloseMenu();
    this.m_currMenuName = this.GetMenuName();
  };
  this.SwitchToScenario(n"MenuScenario_Idle");
}

@addMethod(MenuScenario_RadialHubMenu)
protected cb func OnEDGEmapLeaveHub() -> Bool {
  if NotEquals(this.m_currMenuName, this.GetMenuName()) {
    this.CloseMenu();
    this.m_currMenuName = this.GetMenuName();
  };
  this.SwitchToScenario(n"MenuScenario_Idle");
}

// Fast travel out: with V in a map's place, a click on one of Night City's fast travel pins on
// Night City's own map takes V there through the game's own fast travel (its request and loading
// screen), which the game itself allows only from a fast travel terminal.
@addMethod(WorldMapMenuGameController)
private final func EDGEmapTryTravelOut() -> Bool {
  if this.edgemapTravelling || !IsDefined(this.selectedMappin) || !IsDefined(this.m_player) {
    return false;
  };
  if !IsDefined(EDGEmapSystem.Get().MapAt(this.m_player.GetWorldPosition())) {
    return false;
  };
  if NotEquals(this.selectedMappin.GetMappinVariant(), gamedataMappinVariant.FastTravelVariant) {
    return false;
  };
  let pin = this.selectedMappin.GetMappin() as FastTravelMappin;
  if !IsDefined(pin) || !IsDefined(pin.GetPointData()) {
    return false;
  };
  this.edgemapTravelling = true;
  let request = new PerformFastTravelRequest();
  request.pointData = pin.GetPointData();
  request.player = this.m_player;
  this.GetFastTravelSystem().QueueRequest(request);
  let next = new inkSetNextLoadingScreenEvent();
  next.SetNextLoadingScreenType(inkLoadingScreenType.FastTravel);
  this.QueueBroadcastEvent(next);
  this.m_menuEventDispatcher.SpawnEvent(n"OnEDGEmapLeaveHub");
  return true;
}

// On the press, with the pin under the cursor: the map's own drag starts on the same press of the
// left button, so a release cannot tell a click from a drag's end.
@wrapMethod(WorldMapMenuGameController)
private final func HandlePressInput(e: ref<inkPointerEvent>) -> Void {
  // While the message shows, a press is the message's: the map must not start a drag or a travel.
  if IsDefined(this.edgemapNotice) {
    return;
  };
  if e.IsAction(n"click") || e.IsAction(n"world_map_menu_move_mouse") || e.IsAction(n"world_map_menu_fast_travel") {
    let map = EDGEmapSystem.Get().MapOf(this.GetRootWidget());
    if IsDefined(map) {
      if this.EDGEmapTryTravel(map) {
        return;
      };
    } else {
      if this.EDGEmapTryTravelOut() {
        return;
      };
    };
  };
  wrappedMethod(e);
}
