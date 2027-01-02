// ==UserScript==
// @name         Meldkamer Overzicht
// @namespace    meldkamer-overzicht
// @version      0.21.0
// @description  Alleen-lezen overzicht van posten, personeel, voertuigen, opleidingen, inzetvoorstellen en dekking per veiligheidsregio voor meldkamerspel.com. Voert geen spelhandelingen uit.
// @match        https://www.meldkamerspel.com/*
// @match        https://politie.meldkamerspel.com/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/denman1991/112-Meldkamerspel-script/HEAD/meldkamer-overzicht.user.js
// @downloadURL  https://raw.githubusercontent.com/denman1991/112-Meldkamerspel-script/HEAD/meldkamer-overzicht.user.js
// ==/UserScript==

/*
 * Wat dit script WEL doet:
 *  - op de hoofdpagina drie gegevenslijsten van het spel opvragen (/api/buildings, /api/vehicles
 *    en /api/schoolings, plus /api/alliance_schoolings als van een gevolgde deelnemer de eindtijd ontbreekt),
 *    bij het laden van die pagina, als je het overzicht opent en de gegevens ouder zijn dan
 *    5 minuten, of als je zelf op Vernieuwen klikt. Het eigen venster doet dit elke 5 minuten,
 *    zolang het zichtbaar is;
 *  - zodra je het tabblad Inzetvoorstellen opent: de openbare meldingenlijst (/einsaetze.json, hooguit
 *    eens per 12 uur) en je eigen inzetvoorstellen met hun categorieën (/api/v1/aaos en /api/v1/aao_categories) ophalen en die vergelijken. Je eigen
 *    voorstellen worden opnieuw opgehaald als je er een opslaat, of als ze ouder zijn dan 5 minuten;
 *  - zodra je het tabblad Dekking opent: dezelfde meldingenlijst ophalen en daarmee, samen met de al opgehaalde
 *    gebouwen en voertuigen, in je browser uitrekenen waar je dekking tekortkomt. Ook je eigen POI's (/pois/pois_json)
 *    worden daarvoor opgehaald, hooguit eens per uur of als je op Vernieuwen klikt;
 *  - namen en opleidingen onthouden van pagina's die JIJ opent;
 *  - per ingelezen post onthouden wie is opgeleid en aan welk voertuig die is gekoppeld, alleen in je eigen browser;
 *  - onthouden wie JIJ op een opleiding zet, en melden wanneer die klaar is;
 *  - per ingelezen post onthouden hoe voertuigen en personeel ervoor stonden, en waarschuwen als dat is
 *    veranderd terwijl de personeelslijst al dagen niet is ingelezen;
 *  - op het scherm van een opleiding per gebouw tonen hoeveel opgeleide mensen er tekort zijn. Daarvoor wordt
 *    bij het openen van dat scherm één keer /api/vehicles opgevraagd, als de gegevens ouder zijn dan 5 minuten;
 *  - na jouw klik op Invullen of Aanvullen één formulier voor een inzetvoorstel openen en de velden
 *    alvast invullen. Opslaan doe je altijd zelf.
 * Wat dit script NIET doet: alarmeren, aannemen, opleiden, toewijzen, kopen, inzetvoorstellen opslaan, of uit zichzelf
 * personeelslijsten opvragen. De knop "Lees volgende post in" haalt per klik precies één lijst op.
 *
 * De startlijst met voertuig- en gebouwtypen komt uit LSS-Manager V.4
 * (https://github.com/LSS-Manager/LSSM-V.4, licentie CC BY-NC-SA 4.0).
 * Dit bestand valt daarom onder dezelfde licentie.
 */
(() => {
    'use strict';

    // Voertuigtype: [naam, min. bemanning, max. bemanning, {opleiding: aantal nodig}]
    const BASE = {"v":{"0":["SI-2",1,2],"1":["TS 8/9",1,9],"2":["Autoladder",1,3],"3":["DA - Officier van Dienst",1,1],"4":["Hulpverleningsvoertuig",1,3],"5":["Adembeschermingsvoertuig",1,3],"6":["TST 8/9",1,9],"7":["TST 6/7",1,7],"8":["TST 4/5",1,5],"9":["TS 4/5",1,5],"10":["Slangenwagen",1,9],"11":["Verkenningseenheid Brandweer",1,4,{"VEB":1}],"12":["TST-NB 8/9",1,9],"14":["TST-NB 6/7",1,7],"15":["TST-NB 4/5",1,5],"16":["Ambulance",1,2],"17":["TS 6/7",1,7],"18":["Hoogwerker",1,3],"19":["DA - Hoofdofficier van Dienst",1,1,{"HOvD-B":1}],"20":["DA",1,4],"21":["DB Klein",1,9],"22":["DA Noodhulp",1,2],"23":["Lifeliner",1,4,{"MMT-Bemanningslid":1}],"24":["DA - Adviseur Gevaarlijke stoffen",1,2,{"AGS":1}],"25":["DB Noodhulp",1,2],"26":["Haakarmvoertuig",1,3,{"Brandweerchauffeur-zwaar":1}],"27":["Adembeschermingshaakarmbak",0,0],"28":["Politiehelikopter",1,3,{"Politiehelikopter":1}],"29":["Watertankhaakarmbak",0,0],"30":["Zorgambulance",1,2],"31":["Commandovoertuig",1,3,{"Brandweerchauffeur-zwaar":1}],"32":["Commandohaakarmbak",0,0],"33":["Waterongevallenvoertuig",4,6,{"Duiker/Duikploegleider":4}],"34":["Watertankwagen",1,3],"35":["Officier van Dienst - Politie",1,1,{"Officier van Dienst - Politie":1}],"36":["Waterongevallenaanhanger",0,0],"37":["MMT-Auto",1,4,{"MMT-Bemanningslid":1}],"38":["Officier van Dienst - Geneeskunde",1,1,{"Officier van Dienst Geneeskunde":1}],"39":["ME Commandovoertuig",2,4,{"Mobiele Eenheid":2}],"40":["ME Flexbus",4,8,{"Mobiele Eenheid":4}],"41":["Crashtender (8x8)",2,3,{"Vliegtuigbrandbestrijding":2}],"42":["Crashtender (6x6)",2,3,{"Vliegtuigbrandbestrijding":2}],"43":["Crashtender (4x4)",2,3,{"Vliegtuigbrandbestrijding":2}],"44":["Airport Fire Officer / On Scene Commander",1,2,{"Airport Fire Officer / On Scene Commander":1}],"45":["Dompelpomphaakarmbak",0,0],"46":["DM-Politie",1,1,{"Motoragent":1}],"47":["DA Hondengeleider",1,2,{"Hondengeleider":1}],"48":["DB Hondengeleider",1,2,{"Hondengeleider":1}],"49":["PM-OR | Materieelvoertuig - Oppervlakteredding",4,9,{"Oppervlakteredder":4}],"50":["TS-OR | Tankautospuit - Oppervlakteredding",4,9,{"Oppervlakteredder":4}],"51":["HulpverleningsHaakarmbak",0,0],"52":["Rapid Responder",1,1],"53":["AT-Commandant",1,2,{"Operator AT":1}],"54":["AT-Operator",2,4,{"Operator AT":2}],"55":["AT-Materiaalwagen",1,2,{"Operator AT":1}],"56":["DA Voorlichter",1,1,{"Voorlichter":1}],"57":["DA Officier van Dienst - Geneeskundig / Rapid Responder",1,1,{"Officier van Dienst Geneeskunde":1}],"58":["DB Arrestantenvervoer",1,2],"59":["Noodhulp - Onopvallend",1,2],"60":["DB Biketeam",1,2,{"Biketeam":1}],"61":["Slangenhaakarmbak",0,0],"62":["TS-HV | Tankautospuit-Hulpverlening",3,7],"63":["DM - Rapid Responder",1,1],"64":["ME Aanhoudingseenheid",6,8,{"AE-er":6}],"65":["DA Terreinwaardig - Reddingsbrigade",2,4,{"Waterredder":2}],"66":["Kusthulpverleningsvoertuig",2,6,{"Waterredder":2}],"67":["Bootaanhanger Reddingsbrigade",0,0],"68":["SB",2,3,{"Brandweerchauffeur-zwaar":2}],"69":["SBH",0,0],"70":["SBA",0,0],"71":["MSA",0,0],"72":["DPA",0,0],"73":["Vrachtwagen - Bereden Brigade",1,4,{"Bereden Brigade eenheden":1}],"74":["Bereden Brigade Aanhanger",0,0,{"Bereden Brigade eenheden":0}],"75":["Dienstauto terreinvaardig - Noodhulp",1,2],"76":["Quad",1,1,{"Waterredder":1}],"77":["KW-boot",2,6,{"Kapitein":1,"Waterhandhaving":1}],"78":["RB-K",2,4,{"Kapitein":2}],"79":["RB-G",2,6,{"Kapitein":2}],"80":["SAR-heli",2,3,{"SAR Piloot":2}],"81":["DA-RWS | Dienstvoertuig weginspecteur Rijkswaterstaat",1,2,{"Weginspecteur":1}],"82":["DM-RWS | Dienstmotor weginspecteur Rijkswaterstaat",1,1,{"Weginspecteur":1}],"83":["DA-SIG | Signalisatievoertuig",1,2,{"Weginspecteur":1}],"84":["Waterwerper",4,4,{"Kanonnier":4}],"85":["FBO-Heli",2,3,{"Fire Bucket Operator":2}],"86":["DB-Handcrew",7,9,{"Handcrew":7}],"87":["DA-LA-NB",1,1,{"Landelijk Adviseur Natuurbranden":1}],"88":["VW-NB",1,2,{"Brandweerchauffeur-zwaar":1}],"89":["NBH",0,0],"90":["TS-STH",7,7,{"Teamleider STH":2,"Teamlid STH":5}],"91":["HVH-STH",0,0],"92":["DB-USAR",5,9,{"Teamlid USAR":5}],"93":["TS-USAR",4,9,{"Teamlid USAR":4}],"94":["VW-USAR",2,2,{"Brandweerchauffeur-zwaar":2}],"95":["DM-USAR",1,1,{"Teamlid USAR":1}],"96":["Quad-USAR",1,2,{"Teamlid USAR":1}],"97":["DB–Speurhonden",2,4,{"Hondengeleider USAR":2}],"98":["SIV-P",1,2,{"Chauffeur Dienst Infra":1}],"99":["DB-VOA",1,2,{"Verkeersongevallen Analist":1}],"100":["GGB",6,6,{"Geneeskundige bijstandsverlener":6}],"101":["NHT",4,8,{"Noodhulpteamlid":4}],"102":["MC-Ambulance",2,2],"103":["MICU",3,3,{"Intensive Care Teamlid":3}],"104":["Berger-K",1,2,{"Berger":1}],"105":["Berger-G",1,2,{"Berger":1}],"106":["Berger-K (RWS)",1,2,{"Berger":1}],"107":["Berger-G (RWS)",1,2,{"Berger":1}],"108":["Berger-K (Politie)",1,2,{"Berger":1}],"109":["Berger-G (Politie)",1,2,{"Berger":1}],"110":["DAT-KMAR",1,2,{"Marechaussee":1}],"111":["DB-KMAR",1,2,{"Marechaussee":1}],"112":["DM-KMAR",1,1,{"Marechaussee":1}],"113":["DAT-EOD",1,2,{"Bomontmanteling":1}],"114":["DB-EOD",2,2,{"Bomontmanteling":2}],"115":["VW-EOD",2,2,{"Bomontmanteling":2}],"116":["DB-Explosievenhonden",2,2,{"Hondengeleider EOD":2}],"117":["DB-Explosievenduikers",2,2,{"Duiker Defensie":2}],"118":["BA-DDG",0,0],"119":["DB-TEV",1,1,{"Bomverkenner":1}],"120":["DB-VZ",2,4,{"Verzorger":2}],"121":["VZH",0,0],"122":["DB-AH",2,4,{"Hygiënemedewerker":2}],"123":["VZH-AH",0,0],"124":["DB-PC-LOG",1,1,{"Pelotonscommandant Logistiek":1}],"125":["DB-LOG",1,3],"126":["VW-LOG",1,3],"127":["BMH-LOG",0,0],"128":["DB-DRONE",3,3,{"Drone Flightcrew Operator":3}],"129":["DB-TDV",3,3,{"TDV Drone Flightcrew Operator":3}],"130":["SB-BA",2,3,{"Brandweerchauffeur-zwaar":2}],"131":["SB-IB",2,3,{"Brandweerchauffeur-zwaar":2}],"132":["AS",2,3,{"Brandweerchauffeur-zwaar":2}],"133":["TS-IB",1,7,{"Brandweerchauffeur-zwaar":1}],"134":["GSH",0,0],"135":["DB-GS",4,6,{"Gevaarlijke Stoffen Eenheid":4}],"136":["GPH",0,0],"137":["DB-GP",4,6,{"Gevaarlijke Stoffen Eenheid":4}],"138":["BOH-DC",0,0],"139":["TS-BO",6,7,{"Ontsmettings Eenheid":6}],"140":["DB-BO",6,8,{"Ontsmettings Eenheid":6}],"141":["GOH-DC",0,0],"142":["TS-GO",6,7,{"Ontsmettings Eenheid":6}],"143":["DB-GO",6,8,{"Ontsmettings Eenheid":6}],"144":["DB-ICB",1,2,{"Incidentenbestrijder spoor":1}],"145":["OvD-ICB",1,1,{"Officier van Dienst Incidentenbestrijder spoor":1}],"146":["VW-VZ-ICB",1,2,{"Brandweerchauffeur-zwaar":1}],"147":["HA-ICB",1,2,{"Brandweerchauffeur-zwaar":1}],"148":["GM-ICB",1,2,{"Brandweerchauffeur-zwaar":1}],"149":["HSH-ICB",1,2],"150":["VW-HS",1,2,{"Incidentenbestrijder spoor":1}],"151":["BM-VTHS",2,8],"152":["TS-Spoor",1,2,{"Incidentenbestrijder spoor":1}],"153":["DB-RI",2,6,{"Specialist Rietdakbrandbestrijding":2}],"154":["RIA",0,0],"155":["DB-VI",4,6,{"Veeredder":4}],"156":["VIA",0,0],"157":["DB-BRB",3,3,{"Manschap Blusrobot":3}],"158":["Blusboot",2,6,{"Manschap Blusboot":1,"Kapitein Blusboot":1}],"159":["BMH-BRB",0,0]},"b":{"0":"Brandweer kazerne","1":"Meldkamer","2":"Ziekenhuis","3":"Ambulancestandplaats","4":"Brandweer academie","5":"Politie opkomstbureau","6":"MMT Standplaats","7":"Universiteit Geneeskunde","8":"Politie academie","9":"Politiehelikopter standplaats","10":"Uitgangsstelling (UGS)","11":"Politie Hoofdbureau","12":"Cellencomplex","13":"Ambulance VWS-post","14":"Groot gebouwencomplex","15":"Klein gebouwencomplex","16":"Waterreddingspost","17":"Brandweer, Kazerne (klein)","18":"Politie opkomstbureau (klein)","19":"Kustwacht haven","20":"SAR academie","21":"SAR Helikopter platform","22":"Steunpunt Rijkswaterstaat","23":"Militaire hangar","24":"Berger Standplaats","25":"Kazerne defensie","26":"Militaire academie","27":"Standplaats Incidentenbestrijding spoor","28":"Ligplaats Blusboot"},"o":{"Verkenningseenheid Brandweer":"VEB","Hoofd Officier van Dienst - Brandweer":"HOvD-B","Adviseur Gevaarlijke Stoffen":"AGS","Berger Training":"Berger","Noodhulpteam":"Noodhulpteamlid","TDV Drone Flightcrew":"TDV Drone Flightcrew Operator","ME - Aanhoudingseenheid":"AE-er","ME - Waterwerper":"Kanonnier","Bereden Brigade":"Bereden Brigade eenheden","Drone Flightcrew":"Drone Flightcrew Operator","Intensive Care Team":"Intensive Care Teamlid","SAR Helicopter":"SAR Piloot","Water handhaving":"Waterhandhaving","Groot vaarbewijs":"Kapitein","Waterredding":"Waterredder"}};
    // Eis uit de meldingenlijst: [naam, velden van een inzetvoorstel die daaraan voldoen].
    // t + nummer is een los voertuigtype, kmar zijn eigen voertuigtypen met KMAR in de naam.
    const REQ = {"firetrucks":["Tankautospuit","fire"],"platform_trucks":["Redvoertuig","dlk"],"battalion_chief_vehicles":["Officier van Dienst - Brandweer","elw"],"mobile_command_vehicles":["Hoofd Officier van Dienst - Brandweer","elw2"],"elw3":["Commandovoertuig","elw3"],"mobile_air_vehicles":["Adembeschermingsvoertuig","gwa ab_atemschutz_only"],"heavy_rescue_vehicles":["Hulpverleningsvoertuig","rw rw_only"],"water_tankers":["Slangenwagen of watertankwagen","gwl2wasser gwl2wasser_only abl2wasser_only"],"police_cars":["Noodhulpvoertuig","fustw fustw_or_police_motorcycle police_car_3"],"car_carrier":["Bergingsvoertuig","car_carrier t104 t106 t108"],"car_carrier_large":["Bergingsvoertuig (groot)","car_carrier_large t105 t107 t109"],"foam":["Schuimblusvoertuig","foam t68 t69 t70"],"brush_truck":["Tankautospuiten (Terreinvaardig)","brush_truck"],"drone_police":["Drone Team Politie","t128"],"drone_fire":["Team Digitale Verkenning","t129"],"thatched_firefighting":["DB-RI of RIA","thatched_firefighting t153 t154"],"hazmat_vehicles":["Adviseur Gevaarlijke Stoffen","gwgefahrgut"],"gwmess":["Verkenningseenheid Brandweer","gwmesstechnik"],"ovdp":["Officier van Dienst - Politie","ovd_p"],"industrial_response_engine":["SB-BA, SB-IB of AS","industrial_response_engine t130 t131 t132"],"industrial_response_fire_engine":["TS-IB","industrial_response_fire_engine t133"],"spokesman":["Voorlichter","spokesman"],"mass_casualty":["NHT","t101"],"mass_casualty_advanced":["GGB","t100"],"traffic_unit":["Signalisatie Voertuig","any_traffic_unit t81 t82 t83"],"traffic_inspector":["DB-VOA","t99"],"hondengeleider":["Hondengeleider","hondengeleider"],"bike_police":["Biketeam","bike_police"],"railway_fire_engine":["DB-ICB of TS-Spoor","railway_fire_engine t144 t152"],"railway_elw":["Officier van Dienst - Spoor","t145"],"hazard_response_suits":["GPH, DB-GP of RC-Gaspakken","hazard_response_suits t136 t137"],"hazard_response_material":["GSH, DB-GS of RC-Gevaarlijke Stoffen","hazard_response_material t134 t135"],"hazard_response_disinfection":["DB-BO, TS-BO of BOH-DC","hazard_response_disinfection t138 t139 t140"],"hazard_response_disinfection_large":["DB-GO, TS-GO of GOH-DC","hazard_response_disinfection_large t141 t142 t143"],"livestock_hoist":["DB-VI of VIA","livestock_hoist t155 t156"],"railway_recovery":["VW-VZ-ICB","t146"],"railway_material":["GM-ICB","t148"],"railway_electric_response":["BM-VTHS of BU-VTHS","railway_electric_response t151"],"railway_fire_equipment_container":["HSH-ICB of VW-HS","railway_fire_equipment_container t149 t150"],"grukw":["ME Groepsvoertuig","grukw"],"lebefkw":["ME Commandovoertuig","lebefkw"],"ambulances":["Ambulance","rtw t16 t102 t103 ambulance_or_rapid_responder ktw"],"police_horse":["Bereden Brigade (paarden)","police_horse t73 t74"],"gefkw":["Arrestantenvervoer","gefkw"],"police_motorcycle":["DM-P","police_motorcycle t46"],"police_helicopters":["Politiehelikopter","polizeihubschrauber"],"traffic_patrol":["SIV-P of DM-P","traffic_patrol t46 t98"],"wildfire_command":["DA-LA-NB","t87"],"wildfire_equipment":["Natuurbrandbestrijding Uitrusting","t88"],"care_service_command":["PelotonsCommandant - Logistiek","t124"],"fire_aviation":["FBO-Heli","t85"],"detention_unit":["Aanhoudingseenheid","t64"],"diver_units":["Waterongevallen- of oppervlaktereddingsvoertuig","gw_taucher"],"boats":["WOA of BA-RB","boot t36 t67"],"fire_boat":["Blusboot","t158"],"coastal_boat":["RB-K of RB-G","coastal_boat t78 t79"],"coastal_guard_boat":["KW-boot","t77"],"coastal_helicopter":["SAR Helicopter","t80"],"arff":["Crashtender","arff"],"elw_airport":["Airport Fire Officer / On Scene Commander","elw_airport"],"fire_extinguisher_robot":["DB-BRB, BMH-BRB of RC-BU-BRB","fire_extinguisher_robot"],"wasserwerfer":["Waterwerper","t84"],"at_c":["AT-Commandant","at_c"],"at_m":["AT-Materiaalwagen","at_m"],"at_o":["AT-Operator","at_o"],"disaster_response":["TS-STH","t90"],"disaster_response_equipment":["HVH-STH","t91"],"search_and_rescue":["USAR","search_and_rescue t92 t95 t96"],"search_and_rescue_engine":["TS-USAR","t93"],"search_and_rescue_equipment":["VW-USAR","t94"],"rescue_dog_units":["DB–Speurhonden","t97"],"water_rescue":["Strandvoertuig","gw_wasserrettung t65 t66 t76"],"military_police":["KMAR Eenheid","military_police kmar"],"bomb_disposal":["EOD voertuig","bomb_disposal"],"bomb_disposal_dogs":["EOD Honden","t116"],"bomb_disposal_patrol":["TEV","t119"],"bomb_disposal_robot":["RC-Explosievenrobot","bomb_disposal_robot"],"bomb_disposal_diver":["DB-Explosievenduikers","t117"],"bomb_disposal_boat":["BA-DDG","t118"],"oneof_fire_engine_or_rescue":["Tankautospuit of hulpverleningsvoertuig","fire rw rw_only"],"oneof_fire_rescue_or_ladder":["Hulpverleningsvoertuig of Redvoertuig","fire rw rw_only dlk"]};
    // Eisen in liters, pompcapaciteit of personeel; die zijn niet in voertuigen te tellen.
    const NO_VEHICLE = new Set(['water_needed', 'foam_needed', 'min_pump_speed', 'personnel_educations']);
    // Kleine gebouwen hebben in de speldata het typenummer van het grote gebouw.
    const SMALL = { 0: 17, 3: 13, 5: 18 };
    const STATUS_UIT_DIENST = 6;
    const MAX_AGE = 5 * 60 * 1000;
    const KEY = 'meldkamerOverzicht.';

    const load = key => {
        try {
            return JSON.parse(localStorage.getItem(KEY + key)) ?? {};
        } catch {
            return {};
        }
    };
    // De opslag van de browser is beperkt (ongeveer 5 miljoen tekens) en wordt gedeeld met andere scripts.
    let storageFull = false;
    const save = (key, value) => {
        try {
            localStorage.setItem(KEY + key, JSON.stringify(value));
            storageFull = false;
        } catch (e) {
            storageFull = true;
            console.warn('[Meldkamer Overzicht] opslaan mislukt', e);
        }
    };
    const clean = text => (text ?? '').replace(/\s+/g, ' ').trim();

    // ---------- Leren van pagina's die de speler zelf opent ----------

    const learnVehicleName = () => {
        const link = document.querySelector(
            '#vehicle-attr-type a[href^="/fahrzeugfarbe/"]'
        );
        const href = link?.getAttribute('href') ?? '';
        const id = href.match(/^\/fahrzeugfarbe\/(\d+)/)?.[1];
        // Met een ? erin is het een eigen voertuigtype en niet de naam uit het spel.
        if (!id || href.includes('?') || !clean(link.textContent)) return;
        const types = load('vehicleTypes');
        types[id] = { ...types[id], name: clean(link.textContent) };
        save('vehicleTypes', types);
    };

    // Deelnemers aan opleidingen, per personeelsnummer:
    // { name, post, course, schooling, school, since, end, notified, hidden }
    const peopleKey = (id, post, name) => id || `${post}:${name}`;

    // Versies tot en met 0.8.0 herkenden te ruim. Eénmalig: deelnemers die uit een personeelslijst
    // kwamen wissen en die posten opnieuw laten inlezen. Zelf aangemelde deelnemers blijven staan.
    if (!load('repairs').status) {
        const people = load('people');
        const trainings = load('trainings');
        Object.entries(people).forEach(([key, p]) => {
            if ('school' in p) return;
            if (trainings[p.post]) trainings[p.post].reread = true;
            delete people[key];
        });
        save('people', people);
        save('trainings', trainings);
        save('repairs', { ...load('repairs'), status: true });
    }
    // Versies tot en met 0.20.0 bewaarden per post controlegegevens. Die nemen veel ruimte in en zijn niet meer nodig.
    if (!load('repairs').check) {
        const trainings = load('trainings');
        Object.values(trainings).forEach(t => delete t.check);
        save('trainings', trainings);
        save('repairs', { ...load('repairs'), check: true });
    }

    const learnTrainings = (buildingId, page = document) => {
        const table = page.querySelector('#personal_table');
        if (!table) return false;
        const heads = [...table.querySelectorAll('thead th')].map(th => clean(th.textContent).toLowerCase());
        const statusColumn = heads.includes('status') ? heads.indexOf('status') : 4;
        const now = Date.now();
        const people = load('people');
        const counts = {};
        const statuses = {};
        const courses = [];
        const trained = [];
        let staff = 0;
        let trainees = 0;
        const before = Object.fromEntries(
            Object.entries(people).filter(([, p]) => String(p.post) === String(buildingId))
        );
        // De personeelslijst is leidend: alles over deze post opnieuw opbouwen.
        Object.keys(before).forEach(key => delete people[key]);
        table.querySelectorAll('tbody tr').forEach(row => {
            if (row.children.length < 4) return;
            staff++;
            const own = new Set(
                clean(row.children[2].textContent).split(',').map(clean).filter(Boolean)
            );
            own.forEach(name => (counts[name] = (counts[name] ?? 0) + 1));

            const name = clean(row.children[1].textContent);
            const key = peopleKey(row.querySelector('input.personal-delete-checkbox')?.value, buildingId, name);
            const old = before[key];
            const found = findCourse(row.children[statusColumn]);
            if (found.text) statuses[found.text] = (statuses[found.text] ?? 0) + 1;
            // [personeelsnummer, naam, opleidingen als volgnummer in courses, gekoppeld voertuig]
            if (own.size) {
                const numbers = [...own].map(n => (courses.includes(n) ? courses.indexOf(n) : courses.push(n) - 1));
                trained.push([key, name, numbers, clean(row.children[3].textContent)]);
            }
            const course = found.course === '' ? (old?.course ?? '') : found.course;
            if (course !== null) {
                trainees++;
                const bound = clean(row.children[3].textContent);
                const same = old && (!old.course || sameCourse(old.course, course) > 0) && !(old.end <= now) &&
                    (!found.schooling || !old.schooling || old.schooling === found.schooling);
                people[key] = same
                    ? { ...old, name, bound, course: course || old.course, schooling: found.schooling ?? old.schooling }
                    : { name, bound, post: +buildingId, course, schooling: found.schooling, since: now };
            } else if (old?.end && old.end <= now && !old.hidden && !clean(row.children[3].textContent)) {
                // Klaar, maar nog niet aan een voertuig gekoppeld: melding laten staan.
                people[key] = { ...old, name };
            }
        });
        save('people', people);
        const all = load('trainings');
        all[buildingId] = { at: now, staff, counts, statuses: trainees ? {} : statuses, courses, trained };
        save('trainings', all);
        return true;
    };

    // Leest de cel in de kolom Status: "In opleiding: Teamlid USAR", met een link naar de opleiding.
    // Alleen die tekst telt. course: null = niet in opleiding, '' = wel, maar de naam is onbekend.
    function findCourse(cell) {
        const text = clean(cell?.textContent);
        const match = text.match(/^in opleiding\b\s*:?\s*(.*)$/i);
        if (!match) return { text, course: null, schooling: null };
        const link = cell.querySelector('a[href*="/schoolings/"]');
        const schooling = +(link?.getAttribute('href').match(/schoolings\/(\d+)/)?.[1] ?? 0) || null;
        return { text, course: clean(link?.textContent) || match[1], schooling };
    }

    // 2 = zelfde naam, 1 = de ene naam zit in de andere ("Brandweer - Teamlid USAR"), 0 = anders.
    function sameCourse(a, b) {
        const [x, y] = [a, b].map(t => clean(t).toLowerCase());
        if (!x || !y) return 0;
        return x === y ? 2 : x.includes(y) || y.includes(x) ? 1 : 0;
    }

    // Onthoud wie de speler zelf op een opleiding zet, op het moment van versturen.
    const watchEducationForm = () =>
        document.addEventListener('submit', event => {
            const form = event.target;
            if (!/\/education\/?$/.test(form.getAttribute?.('action') ?? '')) return;
            const boxes = [...document.querySelectorAll('.schooling_checkbox:checked')];
            if (!boxes.length) return;
            const [, kind, id] = location.pathname.match(/^\/(buildings|schoolings)\/(\d+)/) ?? [];
            const radio = document.querySelector('input[name="education"]:checked');
            const course = clean(
                document.querySelector('#education_select')?.selectedOptions?.[0]?.textContent ??
                    radio?.closest('label')?.textContent ?? radio?.parentElement?.textContent
            );
            const people = load('people');
            boxes.forEach(box => {
                const post = box.getAttribute('building_id') ??
                    box.closest('[id^="personal_table_"]')?.id.match(/\d+$/)?.[0];
                if (!post) return;
                const education = document.getElementById(`school_personal_education_${box.value}`);
                people[box.value] = {
                    name: clean(education?.previousElementSibling?.textContent) || `Personeelslid ${box.value}`,
                    bound: clean(education?.nextElementSibling?.textContent),
                    post: +post,
                    course,
                    schooling: kind === 'schoolings' ? +id : null,
                    school: kind === 'buildings' ? +id : null,
                    since: Date.now(),
                    fresh: true,
                };
            });
            save('people', people);
        }, true);

    const learnBuildingNames = () => {
        const options = document.querySelectorAll(
            '#building_building_type option'
        );
        if (!options.length) return;
        const types = load('buildingTypes');
        let changed = false;
        options.forEach(({ value, textContent }) => {
            const name = clean(textContent);
            if (!/^\d+$/.test(value) || !name || types[value] === name) return;
            types[value] = name;
            changed = true;
        });
        if (changed) save('buildingTypes', types);
    };

    const path = location.pathname;
    if (/^\/vehicles\/\d+\/?$/.test(path)) learnVehicleName();
    const personnelPage = path.match(/^\/buildings\/(\d+)\/personals\/?$/);
    if (personnelPage) learnTrainings(personnelPage[1]);
    if (/^\/(buildings|schoolings)\/\d+\/?$/.test(path)) watchEducationForm();

    // Vult het geopende formulier in met wat de speler in het overzicht heeft gekozen. Verstuurt niets.
    const fillPresetForm = () => {
        const wanted = new URLSearchParams(location.search).get('mko');
        const plan = load('fill');
        const form = document.querySelector('[name="aao[caption]"]')?.form;
        if (!wanted || plan.id !== wanted || !form || Date.now() - plan.at > 30 * 60 * 1000) return;
        const filled = [];
        const missed = [...plan.notes];
        const set = (input, value) => {
            input.value = value;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
            input.style.outline = '3px solid #e08a00';
        };
        const field = name => form.querySelector(`[name="${name}"]:not([type=hidden])`);
        plan.fields.forEach(([name, value, label]) => {
            const input = field(name);
            if (!input) return missed.push(`${label}: ${value} (veld niet gevonden)`);
            const before = +input.value || 0;
            if (before >= value) return;
            set(input, value);
            const title = clean(form.querySelector(`label[for="${input.id}"]`)?.textContent).replace(/:$/, '') || label;
            filled.push(`${title}: ${before ? `${before} wordt ` : ''}${value.toLocaleString('nl-NL')}`);
        });
        if (plan.caption && field('aao[caption]')) set(field('aao[caption]'), plan.caption);
        if (plan.category && field('aao[aao_category_id]')) {
            const select = field('aao[aao_category_id]');
            const option = [...select.options].find(o => clean(o.textContent) === plan.category);
            if (option) {
                if (select.value !== option.value) set(select, option.value);
                filled.push(`Categorie: ${plan.category}`);
            }
            else missed.push(`Categorie ${plan.category} bestaat nog niet, kies er zelf een`);
        }
        if (plan.column) {
            const select = field('aao[column_number]');
            if (select && [...select.options].some(o => o.value === String(plan.column))) {
                if (select.value !== String(plan.column)) set(select, plan.column);
                filled.push(`Kolom: ${plan.column}`);
            }
            else missed.push(`Kolom: ${plan.column} (veld niet gevonden)`);
        }
        if (plan.style) {
            const auto = form.querySelector('[name="aao[automatic_text_color]"][type=checkbox]');
            if (auto) auto.checked = plan.style.auto;
            if (field('aao[color]')) set(field('aao[color]'), plan.style.color);
            if (!plan.style.auto && field('aao[text_color]')) set(field('aao[text_color]'), plan.style.text);
        }
        const make = (tag, text = '', ...children) => {
            const node = document.createElement(tag);
            node.append(text, ...children);
            return node;
        };
        const box = make('div', '', make('b', `Ingevuld voor melding ${plan.title}`),
            make('div', filled.join(' | ') || 'Alles stond er al in.'));
        if (missed.length) box.append(make('div', '', make('b', 'Zelf nakijken: '), missed.join(' | ')));
        box.append(make('div', 'Er is nog niets opgeslagen. Controleer het formulier en klik zelf op opslaan.'));
        box.id = 'mko-filled';
        box.style.cssText = 'margin:10px 0;padding:10px 12px;border:2px solid #e08a00;border-radius:6px;background:#fff5e0;color:#1d1d1d;font:14px/1.5 sans-serif';
        form.prepend(box);
    };
    if (/^\/aaos\/(new|\d+\/edit)\/?$/.test(path)) fillPresetForm();

    const getList = async url => {
        const res = await fetch(url, { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`${url} gaf fout ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error(`${url} gaf onverwachte gegevens`);
        return data;
    };

    // ---------- Tekorten op het scherm van een opleiding ----------

    // Hoeveel opgeleide mensen vraagt een voertuig: { opleiding: [minimaal, vol] }.
    // Bij één opleiding moet de hele bemanning die hebben (zo staat het in LSS-Manager), dus vol = de maximale
    // bemanning. Bij meer opleidingen (zoals de KW-boot) geldt per opleiding het vaste aantal.
    const crewNeeds = (needs, max) => {
        const list = Object.entries(needs ?? {});
        return Object.fromEntries(list.map(([name, n]) => [name, [Math.min(n, max), list.length === 1 ? max : Math.min(n, max)]]));
    };

    // Per post en opleiding: [minimaal nodig voor voertuigen in dienst, nodig om alle voertuigen vol te bezetten].
    const saveNeeds = (list, at) => {
        const posts = {};
        list.forEach(v => Object.entries(crewNeeds(BASE.v[v.vehicle_type]?.[3],
            v.max_personnel_override ?? BASE.v[v.vehicle_type]?.[2])).forEach(([name, [least, full]]) => {
            if (!full) return;
            const need = ((posts[v.building_id] ??= {})[name] ??= [0, 0]);
            need[1] += full;
            if (v.fms_real !== STATUS_UIT_DIENST) need[0] += least;
        }));
        save('needs', { at, posts });
    };

    const showShortages = form => {
        const known = new Map(Object.values(BASE.v).flatMap(v => Object.keys(v[3] ?? {})).map(n => [n.toLowerCase(), n]));
        let failed = '';
        let onlyShort = !!load('settings').onlyShort;

        // Geeft null als er nog niets gekozen is.
        const chosenCourse = () => {
            const strip = text => clean(text).replace(/\s*\([^)]*\)$/, '');
            const select = form.querySelector('#education_select');
            const courses = load('courses');
            if (select) {
                // Op een lopende teamopleiding staat alleen de code. Onthoud daarom welke naam erbij hoort.
                const names = Object.fromEntries([...select.options].filter(o => o.value).map(o => [o.value.split(':')[0], strip(o.textContent)]));
                if (Object.entries(names).some(([k, n]) => courses[k] !== n)) save('courses', { ...courses, ...names });
                return select.value ? strip(select.selectedOptions[0]?.textContent) : null;
            }
            const radio = form.querySelector('input[name="education"]:checked');
            if (radio) return strip(radio.closest('label')?.textContent ?? radio.parentElement.textContent);
            return (typeof globalEducationKey === 'undefined' ? null : courses[globalEducationKey]) ?? null;
        };

        // Het spel zet zelf "6 opgeleide personen" bij een gebouw. Dat is actueler dan de ingelezen lijst.
        const badge = (heading, pattern) => {
            for (const node of heading.querySelectorAll('*')) {
                if (node.closest('.mko-need')) continue;
                const match = clean(node.textContent).match(pattern);
                if (match) return +match[1];
            }
            return null;
        };

        // null = het spel heeft het aantal nog niet geladen. Is niemand opgeleid, dan laat het spel de plek leeg.
        const gameCount = heading => {
            const place = heading.querySelector('.personal-select-heading-building');
            return badge(heading, /^(\d+) opgeleide? perso/i) ?? (!place || /laden/i.test(place.textContent) ? null : 0);
        };

        const make = (tag, props, ...children) => {
            const node = Object.assign(document.createElement(tag), props);
            node.append(...children);
            return node;
        };
        const style = make('style', {}, `.mko-hide{display:none!important}
            .mko-need{margin-right:4px}
            #mko-short{margin:10px 0;padding:10px 12px;border:1px solid;border-radius:6px}
            #mko-short .mko-list{max-height:180px;overflow:auto;margin-top:6px}
            #mko-short button{margin:0 4px 4px 0}
            #mko-short label{display:block;font-weight:normal;margin:6px 0 0}`);
        document.head.append(style);
        const box = make('div', { id: 'mko-short' });
        let shown = '';

        // Het spel haalt het aantal opgeleide mensen pas op als een gebouw in beeld komt, en kijkt daar alleen
        // bij scrollen naar. Verschuift de lijst door ons filter, dan blijft er anders "Laden..." staan.
        // Meld daarom één keer per wijziging van de lijst dat er is gescrold. Alleen wat in beeld staat, wordt geladen.
        let layout = '';
        let layoutTimer;
        const listMoved = now => {
            if (now === layout) return;
            layout = now;
            clearTimeout(layoutTimer);
            layoutTimer = setTimeout(() => [window, document.querySelector('#iframe-inside-container')]
                .forEach(x => x?.dispatchEvent(new Event('scroll'))), 400);
        };

        const update = () => {
            const headings = [...form.querySelectorAll('.personal-select-heading[building_id]')];
            if (!headings.length) return;
            const list = headings[0].closest('.panel')?.parentElement ?? headings[0].parentElement;
            if (box.nextElementSibling !== list) list.before(box);

            const chosen = chosenCourse();
            const name = chosen && known.get((BASE.o[chosen] ?? chosen).toLowerCase());
            const needs = load('needs');
            const trainings = load('trainings');
            const now = Date.now();
            const people = Object.values(load('people'))
                .filter(x => name && (BASE.o[x.course] ?? x.course)?.toLowerCase() === name.toLowerCase());
            const rows = headings.map(heading => {
                const id = heading.getAttribute('building_id');
                return { heading, id, need: (name && needs.posts?.[id]?.[name]) || null, trained: gameCount(heading) };
            });
            const short = [];
            let loading = 0;
            let hidden = '';
            rows.forEach(({ heading, id, need, trained }) => {
                let label = '';
                let kind = '';
                let hide = false;
                if (need) {
                    const own = people.filter(x => String(x.post) === id);
                    const read = trainings[id];
                    const busy = Math.max(badge(heading, /^(\d+) (?:perso\S+ )?in opleiding/i) ?? 0, own.filter(x => !(x.end <= now)).length);
                    const have = trained ?? (read
                        ? (read.counts[name] ?? 0) + own.filter(x => x.end <= now && x.end > read.at).length
                        : null);
                    const amount = `${have} van ${need[1]}${busy ? `, ${busy} in opleiding` : ''}`;
                    if (have === null) {
                        loading++;
                        [label, kind] = [`${need[1]} nodig, aantal opgeleid nog niet geladen`, 'default'];
                    }
                    else if (have >= need[1]) [label, kind, hide] = [`Genoeg (${amount})`, 'success', true];
                    else if (have + busy >= need[1]) [label, kind, hide] = [`Genoeg zodra opleiding klaar is (${amount})`, 'info', true];
                    else {
                        const lack = need[1] - have - busy;
                        [label, kind] = [`Nog ${lack} opleiden (${amount})`, have + busy < need[0] ? 'danger' : 'warning'];
                        short.push({ heading, lack });
                    }
                } else hide = true;

                let tag = heading.querySelector('.mko-need');
                if (!label) tag?.remove();
                else {
                    if (!tag) (heading.querySelector('.pull-right') ?? heading).prepend((tag = make('span', {})));
                    const className = `mko-need label label-${kind}`;
                    if (tag.className !== className) tag.className = className;
                    if (tag.textContent !== label) tag.textContent = label;
                }
                const away = !!(onlyShort && name && needs.posts && hide);
                (heading.closest('.panel') ?? heading).classList.toggle('mko-hide', away);
                if (away) hidden += `${id},`;
            });
            listMoved(hidden && `${name}:${hidden}`);

            const titleOf = heading => {
                const copy = heading.cloneNode(true);
                copy.querySelectorAll('.mko-need, .personal-select-heading-building, .label, .pull-right, button').forEach(x => x.remove());
                return clean(copy.textContent) || 'Gebouw';
            };
            const items = short.map(x => ({ ...x, title: titleOf(x.heading) })).sort((a, b) => b.lack - a.lack || a.title.localeCompare(b.title, 'nl', { numeric: true }));
            const total = items.reduce((sum, x) => sum + x.lack, 0);
            const text = !chosen ? 'Kies een opleiding om te zien welke gebouwen mensen tekortkomen.'
                : !name ? `Het script kent geen voertuig dat ${chosen} nodig heeft.`
                : !needs.posts ? (failed || 'Voertuigen worden opgehaald...')
                : items.length ? `${items.length} ${items.length === 1 ? 'gebouw komt' : 'gebouwen komen'} samen ${total} opgeleide ${total === 1 ? 'persoon' : 'personen'} tekort voor ${name}:`
                : `Geen gebouw in deze lijst met een bekend tekort voor ${name}.`;
            const wait = loading && needs.posts ? `Van ${loading} ${loading === 1 ? 'gebouw' : 'gebouwen'} is het aantal nog niet geladen. Het spel laadt dit als het gebouw in beeld komt.` : '';
            const note = failed && needs.posts ? `${failed} Dit is de stand van ${new Date(needs.at).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })}.` : '';
            const state = JSON.stringify([text, wait, note, onlyShort, items.map(x => [x.title, x.lack, x.heading.getAttribute('building_id')])]);
            if (state === shown) return;
            shown = state;
            const toggle = make('input', { type: 'checkbox', checked: onlyShort, onchange: e => {
                onlyShort = e.target.checked;
                save('settings', { ...load('settings'), onlyShort });
                update();
            } });
            box.replaceChildren(make('b', {}, text));
            [wait, note].forEach(x => x && box.append(make('div', {}, x)));
            if (items.length)
                box.append(make('div', { className: 'mko-list' }, ...items.map(x =>
                    make('button', { type: 'button', className: 'btn btn-default btn-xs', title: 'Ga naar dit gebouw',
                        onclick: () => x.heading.scrollIntoView({ block: 'center' }) }, `${x.title}: ${x.lack}`))));
            if (name && needs.posts) box.append(make('label', {}, toggle, ' Toon alleen gebouwen met een tekort'));
        };

        form.addEventListener('change', update);
        let timer;
        new MutationObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(update, 60);
        }).observe(form, { childList: true, subtree: true, characterData: true });
        update();
        const started = Date.now();
        if (!(started - load('needs').at < MAX_AGE))
            getList('/api/vehicles').then(list => saveNeeds(list, started))
                .catch(e => (failed = `Voertuigen ophalen mislukt (${e.message}).`)).then(update);
    };
    const educationForm = /^\/(buildings|schoolings)\/\d+\/?$/.test(path) && document.querySelector('form[action$="/education"]');
    if (educationForm) showShortages(educationForm);

    // Slaat de speler een inzetvoorstel op, geef dat dan door aan het overzicht.
    if (/^\/aaos?(\/|_|$)/.test(path)) {
        const changed = () => save('presetsChanged', { at: Date.now() });
        document.addEventListener('submit', changed, true);
        // Na het opslaan laadt het spel een nieuwe pagina: dan is het zeker verwerkt.
        if (Date.now() - (load('presetsChanged').at ?? 0) < 60 * 1000) changed();
    }

    // Het overzicht zelf hoort alleen op de hoofdpagina, niet in vensters daarbinnen.
    // Het eigen venster gebruikt een lichte pagina van het spel (Contactgegevens) als ondergrond,
    // zodat je login werkt zonder dat het hele spel nog een keer laadt.
    const WINDOW_URL = '/impressum#meldkamer-overzicht';
    if (window !== window.top) return;
    const standalone = path === '/impressum' && location.hash === '#meldkamer-overzicht';
    if (!standalone && (path !== '/' || typeof window.user_id === 'undefined')) return;

    const buildingsPanel = document.querySelector('#buildings');
    if (buildingsPanel)
        new MutationObserver(learnBuildingNames).observe(buildingsPanel, {
            childList: true,
            subtree: true,
        });

    // ---------- Gegevens ophalen en doorrekenen ----------

    let buildings = [];
    let vehicles = [];
    let schoolings = [];
    let fetchedAt = 0;
    let requestedAt = 0;
    let busy = false;
    let error = '';

    const getSchoolings = url =>
        fetch(url, { headers: { Accept: 'application/json' } })
            .then(res => res.json())
            .then(({ result }) => (Array.isArray(result) ? result : []))
            .catch(() => []);

    // Zoek bij elke deelnemer de lopende opleiding op, zodat de eindtijd bekend is.
    const findSchooling = (person, list) => {
        if (person.schooling) return list.find(s => s.id === person.schooling);
        let options = list
            .filter(s => s.running && (!person.school || s.building_id === person.school))
            .map(s => ({ s, score: sameCourse(person.course, s.education_title), end: Date.parse(s.finish_time) }))
            .filter(o => o.score && !isNaN(o.end));
        const best = Math.max(...options.map(o => o.score));
        options = options.filter(o => o.score === best);
        // Lopen er meer met dezelfde naam, dan de laatste: liever een late dan een te vroege melding.
        return options.sort((a, b) => b.end - a.end)[0]?.s;
    };

    const applyEndTimes = (list, allowed = () => true) => {
        const people = load('people');
        let changed = false;
        Object.values(people).forEach(p => {
            if (p.end || !allowed(p)) return;
            const match = findSchooling(p, list);
            const end = Date.parse(match?.finish_time);
            if (!match || isNaN(end)) return;
            Object.assign(p, { end, schooling: match.id, course: match.education_title || p.course });
            delete p.fresh;
            changed = true;
        });
        if (changed) save('people', people);
    };
    // Met de al opgehaalde lijst, dus zonder nieuw verzoek.
    const matchKnown = () => applyEndTimes(schoolings);

    const matchEndTimes = async () => {
        const open = () => Object.values(load('people')).filter(p => !p.end);
        if (!open().length) return;
        matchKnown();
        // Opleidingen op een teamschool staan in een aparte lijst. Alleen zoeken als school of opleiding zeker is.
        if (open().some(p => p.schooling || p.school)) {
            const team = await getSchoolings('/api/alliance_schoolings');
            applyEndTimes(team, p => p.schooling || p.school);
        }
        const people = load('people');
        Object.values(people).forEach(p => delete p.fresh);
        save('people', people);
    };

    const refresh = async () => {
        if (busy) return;
        busy = true;
        render();
        const started = Date.now();
        try {
            const [b, v, s] = await Promise.all([
                getList('/api/buildings'),
                getList('/api/vehicles'),
                // Lukt deze niet, dan blijft de rest van het overzicht gewoon werken.
                getSchoolings('/api/schoolings'),
            ]);
            schoolings = s;

            await matchEndTimes();
            buildings = b;
            vehicles = v;
            cover = null;
            fetchedAt = Date.now();
            requestedAt = started;
            saveNeeds(vehicles, started);
            takeSnapshots();
            error = '';
        } catch (e) {
            error = `Ophalen mislukt, ben je ingelogd in het spel? (${e.message})`;
        }
        busy = false;
        render();
    };

    // ---------- Wijzigingen sinds het inlezen ----------

    const DAY = 24 * 60 * 60 * 1000;
    const staleDays = () => load('settings').staleDays ?? 3;
    // Per voertuig: [buiten dienst, aantal toegewezen personeelsleden]
    const vehicleState = v => [v.fms_real === STATUS_UIT_DIENST ? 1 : 0, v.assigned_personnel_count ?? 0];

    // Leg na het inlezen van een post de stand van de voertuigen vast. Alleen met gegevens die ná het
    // inlezen zijn opgehaald, anders lijkt een wijziging van vlak daarvoor later een nieuwe wijziging.
    const takeSnapshots = () => {
        const trainings = load('trainings');
        const snapshots = load('snapshots');
        const own = new Set(buildings.map(b => String(b.id)));
        const todo = new Set(Object.keys(trainings).filter(id =>
            own.has(id) && snapshots[id]?.at !== trainings[id].at && trainings[id].at <= requestedAt));
        const gone = Object.keys(snapshots).filter(id => !own.has(id));
        if (!todo.size && !gone.length) return;
        gone.forEach(id => delete snapshots[id]);
        todo.forEach(id => (snapshots[id] = { at: trainings[id].at, vehicles: {} }));
        vehicles.forEach(v => {
            if (todo.has(String(v.building_id))) snapshots[v.building_id].vehicles[v.id] = vehicleState(v);
        });
        save('snapshots', snapshots);
    };

    const findChanges = (post, current, snapshot, now) => {
        const { learned } = post;
        if (!learned) return [];
        const amount = (n, one, many) => `${n} ${n === 1 ? one : many}`;
        const changes = [];
        if (learned.staff !== post.staff) changes.push(`personeel van ${learned.staff} naar ${post.staff}`);
        const finished = post.people.filter(x => x.end <= now && x.end > learned.at).length;
        if (finished) changes.push(`${amount(finished, 'persoon', 'personen')} klaar met opleiding`);
        if (snapshot?.at === learned.at) {
            const old = snapshot.vehicles;
            const ids = new Set(current.map(v => String(v.id)));
            const kept = current.filter(v => old[v.id]).map(v => [old[v.id], vehicleState(v)]);
            const added = current.length - kept.length;
            const removed = Object.keys(old).filter(id => !ids.has(id)).length;
            const service = kept.filter(([a, b]) => a[0] !== b[0]).length;
            const assigned = kept.filter(([a, b]) => a[1] !== b[1]).length;
            if (added) changes.push(`${amount(added, 'voertuig', 'voertuigen')} erbij`);
            if (removed) changes.push(`${amount(removed, 'voertuig', 'voertuigen')} weg`);
            if (service) changes.push(`${amount(service, 'voertuig', 'voertuigen')} in of buiten dienst gezet`);
            if (assigned) changes.push(`toegewezen personeel anders bij ${amount(assigned, 'voertuig', 'voertuigen')}`);
        }
        return changes;
    };

    // hiring_automatic: automatisch werven aan of uit. hiring_phase: aantal dagen werving, 0 is geen werving.
    const hiringOf = b => {
        if (b.hiring_automatic === true) return { active: true, auto: true, text: 'Automatisch' };
        if (b.hiring_phase > 0)
            return { active: true, text: `Actief (${b.hiring_phase} ${b.hiring_phase === 1 ? 'dag' : 'dagen'})` };
        if (b.hiring_automatic === undefined && b.hiring_phase === undefined) return { active: null, text: 'Onbekend' };
        return { active: false, text: 'Niet actief' };
    };

    // Hoeveel plekken zijn te vullen als iedereen maar op één voertuig kan zitten?
    const fillSeats = (people, need) => {
        const seats = Object.fromEntries(Object.keys(need).map(name => [name, []]));
        const place = (person, seen) => person.some(name => {
            if (seen.has(name)) return false;
            seen.add(name);
            if (seats[name].length < need[name]) return seats[name].push(person);
            // Vol: kan iemand die er al zit naar een plek voor een andere opleiding?
            const i = seats[name].findIndex(other => other.length > 1 && place(other, seen));
            if (i >= 0) seats[name][i] = person;
            return i >= 0;
        });
        people.forEach(person => place(person, new Set()));
        return Object.values(seats).reduce((sum, x) => sum + x.length, 0);
    };

    // Wie is opgeleid en heeft geen voertuig? En kunnen alle plekken vol zonder iemand dubbel te tellen?
    const judgePeople = (post, now) => {
        Object.assign(post, { idle: [], misplaced: [], freeSeats: {}, doubleShort: 0, doubleCourses: [] });
        post.vehicles.forEach(v => Object.keys(v.needs).forEach(name => {
            const free = Math.max(0, (v.max ?? 0) - v.assigned);
            if (free) post.freeSeats[name] = (post.freeSeats[name] ?? 0) + free;
        }));
        const { learned } = post;
        if (!learned?.trained) return;
        const people = new Map(learned.trained.map(([key, name, numbers, bound]) => [key, { name, bound, courses: numbers.map(i => learned.courses[i]) }]));
        // Wie na het inlezen klaar kwam, heeft er een opleiding bij.
        post.people.filter(x => x.end <= now && x.end > learned.at && x.course).forEach(x => {
            const course = BASE.o[x.course] ?? x.course;
            const person = people.get(x.key) ?? { name: x.name, bound: x.bound ?? '', courses: [] };
            if (!person.courses.includes(course)) person.courses.push(course);
            people.set(x.key, person);
        });

        const busy = new Set(post.trainees.map(x => x.key));
        people.forEach((person, key) => {
            if (busy.has(key)) return;
            if (!person.bound) return post.idle.push(person);
            // Het spel noemt alleen de naam van het voertuig. Hebben er meer dezelfde naam, dan moet het voor allemaal gelden.
            const on = post.vehicles.filter(v => v.name === person.bound);
            if (on.length && !on.some(v => person.courses.some(c => c in v.needs)) && person.courses.some(c => post.freeSeats[c]))
                post.misplaced.push(person);
        });

        const need = {};
        [post.needs, post.laterNeeds].forEach(list => Object.entries(list).forEach(([name, n]) => n && (need[name] = (need[name] ?? 0) + n)));
        const sets = [...people.values()].map(x => x.courses.filter(c => need[c])).filter(x => x.length);
        const double = sets.filter(x => x.length > 1);
        if (!double.length) return;
        const have = name => sets.filter(x => x.includes(name)).length;
        const possible = Object.entries(need).reduce((sum, [name, n]) => sum + Math.min(n, have(name)), 0);
        post.doubleShort = possible - fillSeats(sets, need);
        if (post.doubleShort) post.doubleCourses = [...new Set(double.flat())];
    };
    const perCourse = (list, keep = () => true) => {
        const counts = {};
        list.forEach(x => x.courses.filter(keep).forEach(c => (counts[c] = (counts[c] ?? 0) + 1)));
        return Object.entries(counts).sort((a, b) => b[1] - a[1]);
    };

    const calculate = () => {
        const snapshots = load('snapshots');
        const staleAfter = staleDays() * DAY;
        const learnedVehicles = load('vehicleTypes');
        const learnedBuildings = load('buildingTypes');
        const trainings = load('trainings');
        const unknown = new Map();
        const people = Object.entries(load('people')).map(([key, x]) => ({ ...x, key }));
        const now = Date.now();

        const vehicleType = v => {
            const base = BASE.v[v.vehicle_type];
            const own = learnedVehicles[v.vehicle_type] ?? {};
            const known = !!base || (own.min !== undefined && own.max !== undefined);
            const type = {
                name: own.name ?? base?.[0] ?? `Onbekend type ${v.vehicle_type}`,
                min: own.min ?? base?.[1] ?? 0,
                max: own.max ?? base?.[2] ?? 0,
                needs: base?.[3] ?? {},
                known,
            };
            if (!base) {
                const entry = unknown.get(v.vehicle_type) ?? {
                    id: v.vehicle_type,
                    example: v.id,
                    amount: 0,
                    own,
                };
                entry.amount++;
                unknown.set(v.vehicle_type, entry);
            }
            return type;
        };

        const byBuilding = new Map();
        vehicles.forEach(v => {
            if (!byBuilding.has(v.building_id)) byBuilding.set(v.building_id, []);
            byBuilding.get(v.building_id).push(v);
        });
        const names = new Map(buildings.map(b => [b.id, b.caption]));

        const posts = buildings.map(b => {
            const typeId = b.small_building
                ? (SMALL[b.building_type] ?? b.building_type)
                : b.building_type;
            const learnedName =
                typeId === b.building_type ? learnedBuildings[typeId] : undefined;
            const typeName = learnedName ?? BASE.b[typeId];
            const post = {
                id: b.id,
                name: b.caption,
                type: typeName ?? `Onbekend gebouwtype ${typeId}`,
                typeKnown: !!typeName,
                dispatch: names.get(b.leitstelle_building_id) ?? 'Geen meldkamer',
                staff: b.personal_count ?? 0,
                target: b.personal_count_target ?? 0,
                hiring: hiringOf(b),
                min: 0,
                max: 0,
                outOfService: 0,
                underAssigned: 0,
                incomplete: false,
                people: people.filter(x => x.post === b.id),
                needs: {},
                leastNeeds: {},
                laterNeeds: {},
                crew: 0,
                toAssign: 0,
                learned: trainings[b.id],
                vehicles: [],
            };
            (byBuilding.get(b.id) ?? []).forEach(v => {
                const type = vehicleType(v);
                const max = v.max_personnel_override ?? type.max;
                const assigned = v.assigned_personnel_count ?? 0;
                const active = v.fms_real !== STATUS_UIT_DIENST;
                const maxKnown = type.known || v.max_personnel_override != null;
                const short = active && maxKnown && assigned < max;
                post.vehicles.push({
                    id: v.id,
                    name: v.caption,
                    type: type.name,
                    own: v.vehicle_type_caption,
                    status: v.fms_show,
                    assigned,
                    max: maxKnown ? max : null,
                    needs: type.needs,
                    short,
                });
                // Het benodigde personeel telt alle voertuigen, ook die buiten dienst (status 6).
                if (!type.known) post.incomplete = true;
                post.min += Math.min(type.min, max || type.min);
                post.max += max;
                // Voertuigen met een opleidingseis moeten vol zitten, voor de rest volstaat de minimale bezetting.
                const crew = Object.entries(crewNeeds(type.needs, max));
                post.crew += crew.length ? max : Math.min(type.min, max || type.min);
                if (!active) {
                    post.outOfService++;
                    if (crew.length) post.toAssign += Math.max(0, max - assigned);
                    crew.forEach(
                        ([name, [, n]]) => (post.laterNeeds[name] = (post.laterNeeds[name] ?? 0) + n)
                    );
                    return;
                }
                if (short) post.underAssigned++;
                crew.forEach(([name, [least, full]]) => {
                    post.needs[name] = (post.needs[name] ?? 0) + full;
                    post.leastNeeds[name] = (post.leastNeeds[name] ?? 0) + least;
                });
            });
            // Eén totaal per opleiding: voertuigen in dienst en buiten dienst samen.
            post.trainees = post.people.filter(x => !(x.end <= now));
            const count = (list, name) =>
                list.filter(x => sameCourse(x.course, name) === 2 || (BASE.o[x.course] ?? x.course) === name).length;
            post.hasLater = Object.keys(post.laterNeeds).length > 0;
            post.changes = findChanges(post, byBuilding.get(b.id) ?? [], snapshots[b.id], now);
            post.stale = post.changes.length > 0 && now - post.learned.at >= staleAfter;
            post.trainingShort = post.learned
                ? [...new Set([...Object.keys(post.needs), ...Object.keys(post.laterNeeds)])]
                      .map(name => {
                          // active = minimaal nodig voor wat in dienst is, need = alles vol bezet.
                          const active = post.leastNeeds[name] ?? 0;
                          const need = (post.needs[name] ?? 0) + (post.laterNeeds[name] ?? 0);
                          // Wie na het inlezen klaar kwam, telt al mee.
                          const finished = post.people.filter(x => x.end <= now && x.end > post.learned.at);
                          const have = (post.learned.counts[name] ?? 0) + count(finished, name);
                          return { name, active, need, have, busy: count(post.trainees, name) };
                      })
                      .filter(t => t.have < t.need)
                : [];
            judgePeople(post, now);
            const activeShort = post.trainingShort.some(t => t.have < t.active);
            post.ready =
                post.hasLater && !!post.learned && !post.trainingShort.length &&
                !post.doubleShort && !post.incomplete && post.staff >= post.crew;
            // Werving: 2 = niet actief bij te weinig personeel, 1 = niet actief en niet alles is vol te bezetten.
            const lack = post.staff < post.min ? 2 : post.staff < post.max ? 1 : 0;
            post.hiringShort = post.hiring.active === false ? lack : 0;
            // Automatisch werven werkt naar het personeelsdoel toe. Een te laag doel lost het tekort dus niet op.
            post.targetLow = post.hiring.auto && lack === 2 && post.target < post.min;
            post.hiringSort = post.hiringShort * 10 + (post.targetLow ? 5 : 0) + (post.hiring.active ? 1 : 0);
            post.level =
                post.staff < post.min || activeShort
                    ? 2
                    : post.staff < post.max || post.incomplete || !post.typeKnown || post.trainingShort.length || post.doubleShort
                      ? 1
                      : 0;
            return post;
        });
        return {
            // Scholen, ziekenhuizen e.d. zonder personeel en voertuigen weglaten, onbekende typen nooit.
            all: posts,
            posts: posts.filter(p => p.vehicles.length || p.staff || !p.typeKnown),
            unknown: [...unknown.values()],
        };
    };

    // ---------- Inzetvoorstellen vergelijken met de meldingenlijst ----------

    const LISTS = [['add', 'Toevoegen'], ['fix', 'Aanpassen'], ['small', 'Kleine meldingen'], ['move', 'Naar Seizoen'], ['gone', 'Nummer niet gevonden']];
    const SEASON = 'Seizoen';
    let presets = null;
    let categories = {};
    let missions = null;
    let missionsAt = 0;
    let presetsAt = 0;
    let presetsBusy = false;
    let presetsAgain = false;
    let presetError = '';
    let presetTimer;
    let compared = null;

    // De meldingenlijst wordt gedeeld door Inzetvoorstellen en Dekking: nooit twee keer tegelijk ophalen.
    let missionError = '';
    let missionsLoading = null;
    let missionsTriedAt = 0;
    const loadMissions = () => {
        if (missions && Date.now() - missionsAt <= 12 * 60 * 60 * 1000) return Promise.resolve();
        missionsLoading ??= getList('/einsaetze.json').then(list => {
            missions = list;
            missionsAt = Date.now();
            compared = null;
            cover = null;
        }).finally(() => (missionsLoading = null));
        return missionsLoading;
    };
    // Eigen POI's: [{ lat, lon, caption }]. Lukt het ophalen niet, dan rekent Dekking alleen met het landschap.
    const HOUR = 60 * 60 * 1000;
    let pois = null;
    let poisTotal = 0;
    let poisTriedAt = 0;
    let poiError = '';
    const loadPois = async () => {
        if (Date.now() - poisTriedAt < (poiError ? MAX_AGE : HOUR)) return;
        poisTriedAt = Date.now();
        try {
            const res = await fetch('/pois/pois_json', { headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error(`fout ${res.status}`);
            const { data, paging_info: paging } = await res.json();
            if (!Array.isArray(data)) throw new Error('onverwachte gegevens');
            pois = data.map(p => ({ lat: +p.latitude, lon: +p.longitude, caption: clean(p.caption) })).filter(p => p.caption && isFinite(p.lat) && isFinite(p.lon));
            poisTotal = paging?.count_total ?? pois.length;
            poiError = '';
            cover = null;
        } catch (e) {
            poiError = `POI's ophalen mislukt (${e.message}). Dekking rekent nu alleen met het landschap.`;
        }
        render();
    };
    const loadCover = async () => {
        loadPois();
        // Na een fout pas na 5 minuten opnieuw, tenzij de speler zelf op Vernieuwen klikt.
        if (missionError && Date.now() - missionsTriedAt < MAX_AGE) return;
        missionsTriedAt = Date.now();
        try {
            await loadMissions();
            missionError = '';
        } catch (e) {
            missionError = `Meldingenlijst ophalen mislukt (${e.message})`;
        }
        render();
    };

    async function loadPresets(force = false) {
        if (presetsBusy) {
            // Tijdens het ophalen is er iets opgeslagen: daarna nog één keer.
            presetsAgain ||= force;
            return;
        }
        if (!force && Date.now() - presetsAt < MAX_AGE) return;
        presetsBusy = true;
        // Ook bij een fout pas na 5 minuten vanzelf opnieuw proberen.
        presetsAt = Date.now();
        render();
        try {
            await loadMissions();
            const [list, names] = await Promise.all([
                getList('/api/v1/aaos'),
                // Zonder categorienamen werkt alleen de lijst Naar Seizoen niet.
                fetch('/api/v1/aao_categories', { headers: { Accept: 'application/json' } })
                    .then(res => (res.ok ? res.json() : {})).catch(() => ({})),
            ]);
            presets = list;
            categories = names ?? {};
            presetError = '';
        } catch (e) {
            presetError = `Inzetvoorstellen ophalen mislukt (${e.message})`;
        }
        compared = null;
        presetsBusy = false;
        if (presetsAgain) {
            presetsAgain = false;
            loadPresets(true);
        } else render();
    }

    const vehicleNeeds = m => Object.entries(m.requirements ?? {}).filter(([k, n]) => !NO_VEHICLE.has(k) && typeof n === 'number' && n > 0);
    const chanceOf = (m, k) => m.chances?.[k] ?? 100;
    const needText = (m, needs = vehicleNeeds(m)) => needs
        .map(([k, n]) => `${n}x ${REQ[k]?.[0] ?? k}${chanceOf(m, k) < 100 ? ` (${chanceOf(m, k)}% kans)` : ''}`).join(', ');

    const words = text => clean(text).toLowerCase().split(/[^\p{L}]+/u).filter(w => w.length > 3);
    // Het meldingsnummer vooraan de naam: "0371 Slee" is 371, "305-0 Touringcar" is 305-0.
    const presetNumber = (caption, byId) => {
        const [, zeros, number, variant = ''] = clean(caption).match(/^(0*)(\d+)(-\d+)?(?!\d)/) ?? [];
        if (!number) return null;
        const id = number + variant;
        // "1 Verzorging" is een aantal, geen melding 1: vraag bij één cijfer een overeenkomend woord.
        if (!zeros && !variant && number.length === 1) {
            const name = words(byId.get(id)?.name);
            if (!words(caption).some(w => name.includes(w))) return null;
        }
        return id;
    };

    // Welke voertuigen heeft dit voorstel te weinig voor deze melding?
    const shortage = (preset, m) => {
        const slots = { ...preset.vehicle_classes };
        Object.entries(preset.vehicle_types ?? {}).forEach(([id, n]) => (slots[`t${id}`] = n));
        slots.kmar = Object.entries(preset.vehicle_type_captions ?? {})
            .reduce((sum, [name, n]) => sum + (/kmar/i.test(name) ? n : 0), 0) +
            ['t110', 't111', 't112'].reduce((sum, k) => sum + (slots[k] ?? 0), 0);
        const count = keys => keys.split(' ').reduce((sum, k) => sum + (+slots[k] || 0), 0);
        const extra = m.additional ?? {};
        return vehicleNeeds(m).flatMap(([k, n]) => {
            // Een eis die het script nog niet kent, is niet te beoordelen.
            if (!REQ[k]) return [];
            let have = count(REQ[k][1]);
            if (k === 'firetrucks' && extra.allow_rw_instead_of_lf) have += count('rw rw_only');
            if (k === 'firetrucks' && extra.allow_arff_instead_of_lf) have += count('arff');
            if (k === 'police_cars' && extra.allow_traffic_car_instead_of_fustw) have += count('any_traffic_unit');
            // Paarden tellen per dier, water en schuim kunnen ook in liters zijn ingevuld.
            if ((k === 'police_horse' && have) || (k === 'water_tankers' && slots.wasser_amount) || (k === 'foam' && slots.foam_amount)) have = n;
            return have < n ? [[k, n - have]] : [];
        });
    };

    const fieldName = slot => (/^t\d+$/.test(slot) ? `vehicle_type_ids[${slot.slice(1)}]` : `aao[${slot}]`);
    // Waar een eis in een nieuw voorstel terechtkomt, als dat niet het eerste veld uit REQ is.
    const SLOT = { water_tankers: 'gwl2wasser_only', oneof_fire_rescue_or_ladder: 'rw' };
    const slotFor = k => SLOT[k] ?? REQ[k][1].split(' ')[0];

    // Alles wat er in een nieuw voorstel voor deze melding hoort. Opbouw:
    // water in liters, één ambulance per patiënt (hooguit 100), en één OvD-G zodra er patiënten zijn.
    const planNew = m => {
        const sum = new Map();
        const notes = [];
        const add = (slot, n, label) => sum.set(slot, [(sum.get(slot)?.[0] ?? 0) + n, sum.get(slot)?.[1] ?? label]);
        const req = m.requirements ?? {};
        const extra = m.additional ?? {};
        vehicleNeeds(m).forEach(([k, n]) => {
            if (!REQ[k]) return notes.push(`${n}x ${k} (nieuwe eis, nog onbekend bij het script)`);
            if (k === 'ambulances' || (k === 'water_tankers' && req.water_needed)) return;
            // Een paardenvrachtwagen telt voor vier paarden.
            if (k === 'police_horse') add('t73', Math.ceil(n / 4), REQ[k][0]);
            else add(slotFor(k), n, REQ[k][0]);
        });
        if (req.water_needed) add('wasser_amount', req.water_needed, 'Water');
        if (req.foam_needed && !req.foam) add('foam_amount', req.foam_needed, 'Schuim');
        Object.entries(req.personnel_educations ?? {}).forEach(([name, n]) =>
            name === 'wildfire' ? add('t86', Math.ceil(n / 9), 'DB-Handcrew') : notes.push(`${n} personeelsleden met opleiding ${name}`));
        if (req.min_pump_speed) notes.push(`pompcapaciteit van minstens ${req.min_pump_speed}`);
        const patients = extra.possible_patient ?? 0;
        const ambulances = Math.max(req.ambulances ?? 0, Math.min(patients, 100));
        if (ambulances) add('rtw', ambulances, 'Ambulance');
        if (patients > 100) notes.push(`er zijn maximaal ${patients} patiënten, ingevuld zijn 100 ambulances`);
        if (patients) add('kdow_orgl', 1, 'Officier van Dienst Geneeskunde');
        if (m.chances?.nef) add('nef', 1, 'MMT');
        if (extra.possible_crashed_car_large_max && !req.car_carrier_large) add('car_carrier_large', 1, 'Bergingsvoertuig (groot)');
        if (extra.possible_crashed_car_max && !req.car_carrier) notes.push('misschien een klein bergingsvoertuig nodig');
        return { fields: [...sum].map(([slot, [n, label]]) => [fieldName(slot), n, label]), notes };
    };

    // Alleen de tekorten ophogen, in het veld dat in dit voorstel al wordt gebruikt.
    const planFix = (preset, short) => ({
        notes: [],
        fields: short.map(([k, missing]) => {
            const have = slot => +(slot[0] === 't' && /^t\d+$/.test(slot) ? preset.vehicle_types?.[slot.slice(1)] : preset.vehicle_classes?.[slot]) || 0;
            const slot = REQ[k][1].split(' ').find(have) ?? slotFor(k);
            if (k === 'police_horse') return [fieldName('t73'), Math.ceil(missing / 4), REQ[k][0]];
            return [fieldName(slot), have(slot) + missing, REQ[k][0]];
        }),
    });

    // De kleur die de speler zelf het vaakst gebruikt bij dit soort meldingen.
    const usualStyle = (m, byId) => {
        const tally = new Map();
        presets.forEach(p => {
            const other = byId.get(presetNumber(p.caption, byId));
            if (!p.color || !other || other.additional?.filter_id !== m.additional?.filter_id) return;
            const key = JSON.stringify({ color: p.color, text: p.text_color, auto: !!p.automatic_text_color });
            tally.set(key, (tally.get(key) ?? 0) + 1);
        });
        const best = [...tally].sort((a, b) => b[1] - a[1])[0];
        return best ? JSON.parse(best[0]) : null;
    };

    // Het spel geeft seizoensmeldingen een begin- en einddatum.
    const seasonal = m => !!m?.additional?.date_start;
    const categoryFor = m => (seasonal(m) ? SEASON
        : String(Math.floor(parseInt(m.id, 10) / 100) * 100).padStart(3, '0'));

    // Het spel heeft zes kolommen per categorie; vanaf vijftien voorstellen past een kolom niet meer in beeld.
    const PRESET_COLUMNS = [1, 2, 3, 4, 5, 6];
    const COLUMN_MAX = 15;
    const startDay = m => {
        const start = new Date(m?.additional?.date_start);
        return (start - Date.UTC(start.getUTCFullYear(), 0, 1)) / (24 * 60 * 60 * 1000);
    };
    const byNumber = (a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b, 'nl', { numeric: true });
    // Kiest een kolom, met uitleg als er iets niet past. Kolom 0 betekent: geen plek.
    const columnFor = (m, category, byId, self) => {
        const inside = presets.filter(p => p.id !== self && p.column && clean(categories[p.aao_category_id]) === category);
        const count = c => inside.filter(p => +p.column === c).length;
        const free = PRESET_COLUMNS.filter(c => count(c) < COLUMN_MAX);
        const known = inside.map(p => ({ column: +p.column, id: presetNumber(p.caption, byId) }))
            .map(x => ({ ...x, m: byId.get(x.id) })).filter(x => x.m);
        const id = String(m.id);

        // Seizoensmeldingen komen bij voorstellen uit dezelfde tijd van het jaar.
        if (category === SEASON && seasonal(m)) {
            if (!free.length) return { column: 0, notes: [`alle ${PRESET_COLUMNS.length} kolommen van categorie ${category} hebben al ${COLUMN_MAX} voorstellen of meer, kies zelf een kolom`] };
            const apart = x => {
                const days = Math.abs(startDay(x.m) - startDay(m));
                return Math.min(days, 365 - days);
            };
            const distance = x => Math.abs(parseInt(x.id, 10) - parseInt(id, 10));
            const close = known.filter(x => seasonal(x.m)).map(x => ({ ...x, days: apart(x) }))
                .sort((a, b) => a.days - b.days || distance(a) - distance(b));
            let near = close[0]?.column ?? 1;
            // Is die kolom vol, dan liever een andere kolom uit dezelfde weken of een lege kolom dan een ander seizoen.
            if (!free.includes(near)) near = close.find(x => x.days <= 21 && free.includes(x.column))?.column ?? free.find(c => !count(c)) ?? near;
            return { column: free.find(c => c >= near) ?? free.at(-1), notes: [] };
        }

        // Andere meldingen staan op nummer. De plek in de volledige lijst bepaalt de kolom,
        // zodat er ruimte blijft voor nummers die later worden toegevoegd.
        const all = [...new Set([id, ...known.map(x => x.id),
            ...[...byId.values()].filter(x => !String(x.id).includes('/') && categoryFor(x) === category).map(x => String(x.id))])].sort(byNumber);
        const size = Math.max(COLUMN_MAX, Math.ceil(all.length / PRESET_COLUMNS.length));
        const planned = x => Math.floor(all.indexOf(x) / size) + 1;
        // Volgt de categorie deze indeling grotendeels en past alles erin, dan tellen de uitzonderingen niet mee als grens.
        const fitting = known.filter(x => x.column === planned(x.id));
        const limits = size === COLUMN_MAX && fitting.length >= known.length * 0.7 ? fitting : known;
        const low = Math.max(1, ...limits.filter(x => byNumber(x.id, id) <= 0).map(x => x.column));
        const high = Math.min(PRESET_COLUMNS.length, ...limits.filter(x => byNumber(x.id, id) > 0).map(x => x.column));
        const want = planned(id);
        // Staan de voorstellen zelf niet op volgorde, dan het voorgaande nummer volgen.
        const before = limits.filter(x => byNumber(x.id, id) <= 0).sort((a, b) => byNumber(a.id, b.id)).pop();
        const range = low <= high ? PRESET_COLUMNS.filter(c => c >= low && c <= high) : [before.column];
        const nearest = list => [...list].sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
        const column = nearest(range.filter(c => free.includes(c))) ?? nearest(range);
        const notes = [];
        const wrong = known.filter(x => (byNumber(x.id, id) < 0 && x.column > column) || (byNumber(x.id, id) > 0 && x.column < column));
        if (wrong.length) notes.push(`niet oplopend: ${wrong.slice(0, 5).map(x => `${x.id} staat in kolom ${x.column}`).join(', ')}${wrong.length > 5 ? ` en nog ${wrong.length - 5}` : ''}`);
        if (count(column) >= COLUMN_MAX) notes.push(`kolom ${column} heeft hiermee ${count(column) + 1} voorstellen, zodat de nummers oplopend blijven`);
        return { column, notes };
    };

    const openFilled = r => {
        const byId = new Map(missions.map(m => [String(m.id), m]));
        const plan = r.preset ? {
            ...planFix(r.preset, r.shortList ?? []),
            // Een bestaand voorstel houdt zijn categorie, behalve bij een seizoensmelding.
            category: seasonal(r.mission) ? SEASON : null,
        } : {
            ...planNew(r.mission),
            caption: `${r.id} ${r.mission.name}`,
            category: categoryFor(r.mission),
            style: usualStyle(r.mission, byId),
        };
        // Een bestaand voorstel houdt zijn kolom, tenzij het naar een andere categorie gaat of nog geen kolom heeft.
        const current = r.preset && clean(categories[r.preset.aao_category_id]);
        const target = plan.category ?? current;
        if (target && Object.keys(categories).length && !(r.preset?.column && target === current)) {
            const choice = columnFor(r.mission, target, byId, r.preset?.id);
            plan.column = choice.column;
            plan.notes = [...plan.notes, ...choice.notes];
        }
        save('fill', { ...plan, id: r.id, title: `${r.id} ${r.mission.name}`, at: Date.now() });
        // Steeds een nieuw tabblad, zodat een formulier dat je nog niet hebt opgeslagen blijft staan.
        window.open(`${r.preset ? `/aaos/${r.preset.id}/edit` : '/aaos/new'}?mko=${encodeURIComponent(r.id)}`, '_blank');
    };

    const period = (m, now) => {
        const [start, end] = [m.additional?.date_start, m.additional?.date_end].map(d => Date.parse(d));
        if (isNaN(start) || isNaN(end)) return { order: 1, text: '' };
        const day = t => new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
        const active = start <= now && now <= end;
        return { order: active ? 0 : 2, text: active ? `Nu actief, t/m ${day(end)}` : `Buiten periode (${day(start)} t/m ${day(end)})` };
    };

    const comparePresets = () => {
        if (compared) return compared;
        const now = Date.now();
        const ignored = load('presetsIgnored');
        // Varianten door uitbreidingen (met / in het nummer) horen bij de hoofdmelding.
        const list = missions.filter(m => !String(m.id).includes('/'));
        const byId = new Map(list.map(m => [String(m.id), m]));
        const own = new Map();
        const gone = [];
        presets.forEach(p => {
            const id = presetNumber(p.caption, byId);
            if (!id) return;
            if (!byId.has(id)) gone.push({ key: `gone:${p.id}`, id, preset: p, needs: '', order: 1, credits: 0, size: 0 });
            else own.set(id, [...(own.get(id) ?? []), p]);
        });
        const row = (m, kind) => ({
            key: `${kind}:${m.id}`, id: String(m.id), mission: m, needs: needText(m) || 'Geen vaste voertuigeis',
            when: period(m, now).text, order: period(m, now).order, credits: m.average_credits ?? 0, size: vehicleNeeds(m).length,
        });
        const missing = list.filter(m => !own.has(String(m.id))).map(m => row(m, 'add'));
        const fix = [...own].flatMap(([id, items]) => {
            const m = byId.get(id);
            // Bij meer voorstellen met hetzelfde nummer is het goed als er één klopt.
            const best = items
                .map(preset => ({ preset, short: shortage(preset, m).filter(([k]) => chanceOf(m, k) >= 100) }))
                .map(x => ({ ...x, total: x.short.reduce((sum, [, n]) => sum + n, 0) }))
                .sort((a, b) => a.total - b.total)[0];
            return best.total ? [{ ...row(m, 'fix'), preset: best.preset, short: needText(m, best.short), shortList: best.short, total: best.total }] : [];
        });
        const move = !Object.keys(categories).length ? [] : [...own].flatMap(([id, items]) =>
            !seasonal(byId.get(id)) ? [] : items
                .filter(p => clean(categories[p.aao_category_id]) !== SEASON)
                .map(preset => ({ ...row(byId.get(id), 'move'), key: `move:${preset.id}`, preset, move: true, from: categories[preset.aao_category_id] ?? 'Geen categorie' })));
        const order = (a, b) => a.order - b.order || (b.total ?? 0) - (a.total ?? 0) || b.credits - a.credits || a.id.localeCompare(b.id, 'nl', { numeric: true });
        const finish = rows => rows.map(r => ({ ...r, ignored: !!ignored[r.key] })).sort(order);
        compared = {
            // Vanaf drie soorten voertuigen loont een eigen voorstel; de rest kan met losse knoppen.
            add: finish(missing.filter(r => r.size >= 3)),
            fix: finish(fix),
            small: finish(missing.filter(r => r.size < 3)),
            move: finish(move),
            gone: finish(gone),
        };
        return compared;
    };

    // ---------- Dekking: vaste gegevens ----------

    // Veiligheidsregio's 2024 (vereenvoudigde grenzen, in duizendsten van graden) en middelpunten van gemeenten.
    // Bron: CBS gebiedsindelingen via PDOK, licentie CC BY 4.0.
    const GEO = {"r":[["Groningen",[[7093,52838,89,104,31,69,-10,102,-24,26,39,59,-12,38,-102,16,-20,46,-116,21,-71,37,-15,84,-68,23,-68,3,-147,-28,-231,-22,-62,-23,-45,21,-70,-3,27,-47,69,-23,-8,-38,-61,-61,12,-24,-53,-51,29,-52,109,-21,29,-7,64,91,78,26,44,-9,105,-89,102,13,200,-126,90,-74,13,-11,0,-35]]],["Fryslân",[[6287,53341,-66,1,-59,27,29,42,-303,-20,-301,-91,-138,-80,-45,-98,-55,-44,-56,-11,-127,-67,1,-1,130,68,47,7,64,-54,-1,-110,-50,-26,41,-27,147,-24,100,27,68,-22,12,6,65,-40,5,3,81,-6,96,41,17,-20,5,-3,3,-2,28,6,95,31,87,37,50,37,76,-22,60,27,35,39,-65,62,5,33,-53,27,-109,21,-29,52,53,51,-12,24,61,61],[5100,53301,-64,1,-182,-80,65,-6,53,49],[5543,53439,-48,5,-294,-49,92,-25,91,32,75,3],[6379,53507,-34,9,-195,-19,11,-25,91,6]]],["Drenthe",[[6315,53094,53,-27,-5,-33,65,-62,-35,-39,-60,-27,-76,22,-50,-37,-87,-37,82,-60,-82,-44,43,-70,56,4,4,-1,5,-2,6,-1,-1,-1,4,-1,6,1,5,-3,-1,-3,4,-1,1,-2,4,0,1,0,9,-2,168,-42,85,-12,-5,32,101,28,71,-21,22,-5,-3,-5,-4,-1,6,-2,-2,-7,5,-5,67,24,120,-1,42,-13,116,6,17,166,21,28,-53,35,0,35,-13,11,-90,74,-200,126,-102,-13,-105,89,-44,9,-78,-26,-64,-91]]],["IJsselland",[[5795,52807,127,-56,61,-93,3,-35,-90,-5,-53,-7,15,-65,-1,-2,-1,-25,10,0,21,-2,23,-20,25,-20,1,0,1,-1,14,8,103,16,48,-34,13,-52,1,-9,3,-2,12,-3,-44,-46,-9,-2,-2,-6,1,-7,-1,-4,-2,-2,6,-15,6,-16,13,-2,2,1,29,-40,-6,-7,13,-5,7,-3,5,2,1,0,4,-4,-12,-10,6,-6,12,-3,2,-1,1,-6,3,6,2,2,0,1,-1,4,172,-4,43,19,-54,44,-1,12,7,49,55,29,62,89,54,22,137,-20,56,15,29,77,-17,65,-5,5,2,7,-6,2,4,1,3,5,-22,5,-71,21,-101,-28,5,-32,-85,12,-168,42,-9,2,-1,0,-4,0,-1,2,-4,1,1,3,-5,3,-6,-1,-4,1,1,1,-6,1,-5,2,-4,1,-56,-4,-43,70,82,44,-82,60,-95,-31,-28,-6,-3,2,-5,3,-17,20,-96,-41]]],["Twente",[[6382,52246,34,-4,63,-59,111,-1,83,-22,-2,-4,2,-1,0,-4,1,-8,-6,-6,93,-18,94,1,27,36,69,25,38,46,72,8,-35,57,46,60,-78,113,-52,-30,-88,25,-79,0,-77,26,-56,-15,-137,20,-54,-22,-62,-89,-55,-29,-7,-49,1,-12]]],["Noord- en Oost-Gelderland",[[5856,52519,-39,-62,-65,-45,-16,-7,-62,-18,-56,-28,-43,-11,-15,-10,-2,-20,-4,-6,-10,-19,-13,-19,-6,-5,-19,-3,-29,-5,2,-3,71,-56,83,6,93,35,25,-49,41,3,18,-46,50,-2,23,-43,73,-33,21,5,32,-4,-3,-8,62,22,64,-32,-10,-21,26,7,4,0,7,-5,17,2,0,-3,1,-5,0,-6,0,-3,0,-2,-3,-2,-7,-2,-6,-2,-4,-10,1,-2,1,-2,-69,-32,1,-29,77,-38,47,-33,86,-3,62,-30,102,20,210,61,47,-20,107,68,-2,30,-74,34,-65,12,8,30,55,15,10,34,-93,18,6,6,-1,8,0,4,-2,1,2,4,-83,22,-111,1,-63,59,-34,4,-43,-19,-172,4,1,-4,0,-1,-2,-2,-3,-6,-1,6,-2,1,-12,3,-6,6,12,10,-4,4,-1,0,-5,-2,-7,3,-13,5,6,7,-29,40,-2,-1,-13,2,-6,16,-6,15,2,2,1,4,-1,7,2,6,9,2,44,46,-12,3,-3,2,-1,9,-13,52,-48,34,-103,-16,-14,-8,-1,1,-1,0,-25,20,-23,20,-21,2]]],["Gelderland-Midden",[[5477,52261,-70,-11,-3,-3,6,-28,30,-48,49,-23,23,-14,-24,-18,-4,-10,48,-4,12,0,27,-54,16,-37,4,-4,35,-50,-1,-5,-19,-9,55,1,65,-57,106,-15,44,9,1,-4,78,-20,11,-3,51,27,46,-16,104,-24,-30,45,31,15,-77,38,-1,29,69,32,-1,2,-1,2,4,10,6,2,7,2,3,2,0,2,0,3,0,6,-1,5,0,3,-17,-2,-7,5,-4,0,-26,-7,10,21,-64,32,-62,-22,3,8,-32,4,-21,-5,-73,33,-23,43,-50,2,-18,46,-41,-3,-25,49,-93,-35,-83,-6,-71,56]]],["Gelderland-Zuid",[[5606,51943,-120,41,-13,-1,-140,-26,-86,20,-57,-14,-73,-65,-3,-9,-27,-5,-23,-23,-29,4,-8,-6,-29,-4,2,-11,9,-1,-15,-17,6,-5,67,-40,71,-8,-10,-35,5,-6,30,11,49,0,84,-6,58,18,48,66,187,9,191,-78,84,6,89,-10,38,18,-46,58,91,19,27,22,-46,16,-51,-27,-11,3,-78,20,-1,4,-44,-9,-106,15,-65,57]]],["Utrecht",[[5407,52250,-81,32,-20,-4,-40,4,-41,-57,-9,-19,-23,-28,-69,3,-91,3,5,11,-16,7,13,3,7,19,1,0,-2,5,23,52,-51,23,-56,-25,-31,1,-57,-28,-11,-4,-6,-6,-23,-11,-24,-3,-6,-2,0,-7,75,-63,-41,-11,-8,-38,4,-57,-26,-36,32,-28,22,-19,9,-15,12,-14,51,12,27,-34,68,-35,11,-16,29,-4,23,23,27,5,3,9,73,65,57,14,86,-20,140,26,13,1,120,-41,19,9,1,5,-35,50,-4,4,-16,37,-27,54,-12,0,-48,4,4,10,24,18,-23,14,-49,23,-30,48,-6,28]]],["Noord-Holland Noord",[[5166,53000,-112,-59,-86,-11,-93,-42,-66,23,-30,44,-62,-8,-37,-137,-37,-59,-45,-220,72,0,80,7,9,-1,19,-3,-5,-5,2,-6,-3,-2,10,-1,60,23,73,66,35,-14,58,13,38,34,82,-22,71,16,47,50,41,4,0,1,-4,49,-90,15,-47,-13,-42,32,10,72,-75,85,128,68],[4879,53157,-38,26,-117,-115,-15,-46,28,-33,110,45,50,45,11,56]]],["Zaanstreek-Waterland",[[4772,52521,-66,-37,-31,-28,64,-25,124,-1,1,0,24,-4,18,-4,39,-7,38,12,85,-10,-19,22,37,65,-78,104,-58,-13,-35,14,-73,-66,-60,-23]]],["Kennemerland",[[4598,52531,-44,-70,1,-38,-61,-95,70,-19,-7,-90,113,12,118,58,29,23,-61,44,-17,75,-64,25,31,28,66,37,3,2,-2,6,5,5,-19,3,-9,1,-80,-7]]],["Amsterdam-Amstelland",[[5064,52281,28,34,-65,23,-53,34,94,45,-85,10,-38,-12,-39,7,-18,4,-24,4,-1,0,-124,1,17,-75,61,-44,-29,-23,-118,-58,26,1,8,2,19,-18,2,-3,8,-6,2,0,13,8,31,13,16,-1,4,-1,6,2,24,3,23,11,6,6,11,4,57,28,31,-1,56,25]]],["Gooi en Vechtstreek",[[5326,52282,-8,4,-4,17,-140,1,-35,21,-1,1,-111,12,65,-23,-28,-34,-23,-52,2,-5,-1,0,-7,-19,-13,-3,16,-7,-5,-11,91,-3,69,-3,23,28,9,19,41,57,40,-4]]],["Haaglanden",[[4443,52145,-69,42,-249,-185,107,-59,27,-15,34,-7,43,25,115,50,8,6,-2,3,1,11,49,17,50,28,-27,19,-38,10,-20,30,-7,7,-22,-15,-4,-2]]],["Hollands Midden",[[4799,52226,-4,1,-16,1,-31,-13,-13,-8,-2,0,-8,6,-2,3,-19,18,-8,-2,-26,-1,-113,-12,7,90,-70,19,-120,-141,69,-42,-4,-35,4,2,22,15,7,-7,20,-30,38,-10,27,-19,-3,-92,65,-36,-8,-26,4,-18,5,1,96,6,75,24,20,5,21,14,46,-1,-12,14,-9,15,-22,19,-32,28,26,36,-4,57,8,38,41,11,-75,63]]],["Rotterdam-Rijnmond",[[4125,52002,-28,-17,-113,0,-21,-31,21,-36,84,-69,-68,0,-140,-35,-21,-56,3,-2,55,38,92,8,70,-90,96,-29,2,-1,124,-27,113,39,10,5,-6,12,-69,-8,-66,25,-75,48,-144,43,30,24,173,-58,17,18,133,28,157,-1,31,13,15,-4,29,15,-14,35,-4,18,8,26,-65,36,3,92,-50,-28,-49,-17,-1,-11,2,-3,-8,-6,-115,-50,-43,-25,-34,7,-27,15]]],["Zuid-Holland-Zuid",[[5035,51865,-11,16,-68,35,-27,34,-51,-12,-46,1,-21,-14,-20,-5,-75,-24,-96,-6,-5,-1,14,-35,-29,-15,-15,4,-31,-13,-157,1,-133,-28,-17,-18,2,-19,100,-23,49,-32,132,-10,106,16,1,0,7,2,93,37,60,44,49,-1,73,28,51,-3,24,2,15,17,-9,1,-2,11,29,4]]],["Zeeland",[[4155,51683,-63,-16,-77,20,-42,46,-59,-2,-72,25,-3,2,-26,-17,-103,-10,-31,-24,10,-29,33,-15,-39,-40,-2,-23,-47,-11,-82,1,-114,-48,-5,-14,142,-89,117,5,120,-58,89,9,20,50,54,17,87,-48,95,-19,40,12,80,-31,-1,49,-57,80,17,38,-44,51,45,40,-68,20,-12,28],[3807,51697,70,-30,13,-34,-55,-27,-120,-14,-33,9,32,34,11,34],[4097,51667,-22,-54,-70,-37,72,-51,87,-2,50,-31,9,-53,-90,-8,-40,15,-50,57,-146,57,-28,36,45,33,54,-15,103,18],[3519,51407,-149,-35,-12,-57,49,-58,43,-15,78,4,-13,41,76,17,204,-48,-4,-42,95,-14,120,42,52,1,108,50,69,55,-29,26,-67,-13,-86,5,-35,35,-151,-65,-144,14,-36,21]]],["Midden- en West-Brabant",[[4994,51826,-24,-2,-51,3,-73,-28,-49,1,-60,-44,-93,-37,-7,-2,-1,0,-34,-20,-112,-14,-86,16,-10,-5,-44,-46,-113,-14,-45,-40,44,-51,-17,-38,57,-80,1,-49,58,2,50,-24,47,21,-40,33,5,34,45,27,96,13,37,-49,95,-7,83,74,87,-21,-51,-70,97,8,43,-21,75,49,7,27,68,-1,23,-42,89,1,36,77,17,19,29,27,-26,34,32,18,-10,5,-23,13,-9,-5,-13,0,-13,-2,-19,23,-86,-3,-1,54,4,19,24,23,-5,6,10,35,-71,8,-67,40]]],["Brabant-Noord",[[5133,51732,-24,-23,-4,-19,1,-54,86,3,19,-23,13,2,13,0,9,5,23,-13,10,-5,-32,-18,26,-34,78,-9,79,-9,70,-14,151,61,136,16,51,-32,53,-6,16,-8,28,2,70,16,7,-3,6,-4,16,-8,-14,67,-48,24,-17,63,-55,11,-36,38,-84,-6,-191,78,-187,-9,-48,-66,-58,-18,-84,6,-49,0]]],["Brabant-Zuidoost",[[5102,51429,-31,-36,61,-46,110,-42,-16,-37,191,-6,68,38,73,-38,8,-41,53,8,7,45,46,41,202,38,57,32,-59,65,-19,54,-5,21,-10,41,-51,32,-136,-16,-151,-61,-70,14,-79,9,-78,9,-29,-27,-17,-19,-36,-77]]],["Limburg-Noord",[[5864,51758,36,-38,55,-11,17,-63,48,-24,14,-67,-16,8,-6,4,-7,3,-70,-16,-28,-2,-16,8,-53,6,10,-41,5,-21,19,-54,59,-65,-57,-32,-202,-38,-46,-41,-7,-45,-53,-8,92,-36,109,-1,89,-39,-46,-27,-11,-58,78,-28,61,3,72,56,82,44,-19,108,52,32,44,58,57,27,-21,40,19,75,-12,38,-55,54,-66,39,26,51,-80,16,-43,65,-41,10]]],["Limburg-Zuid",[[5799,51060,-41,-26,-2,-76,-30,-37,-82,-50,12,-47,38,-12,1,-57,82,28,30,-27,214,-2,-2,92,58,15,5,61,-64,13,-1,48,-111,19,-29,30]]],["Flevoland",[[5713,52838,-53,-10,-65,-65,-2,-100,59,-46,-93,-25,-58,-36,-101,93,-113,42,0,-1,112,-41,68,-77,-32,-61,-306,-128,9,-57,1,-1,82,9,93,-31,4,-17,8,-4,81,-32,70,11,29,5,19,3,6,5,13,19,10,19,4,6,2,20,15,10,43,11,56,28,62,18,16,7,65,45,39,62,1,25,1,2,-45,31,-158,20,8,16,169,0,132,26,19,19,-61,93,-127,56,-5,-3,-65,40]]]],"g":[["Eemsdelta",5332,685],["Groningen",5322,657],["Westerkwartier",5323,634],["Almere",5238,525],["Stadskanaal",5300,701],["Midden-Groningen",5318,680],["Veendam",5309,688],["Westerwolde",5301,714],["Zeewolde",5234,546],["De Fryske Marren",5291,576],["Noardeast-Fryslân",5336,602],["Achtkarspelen",5320,613],["Ameland",5345,579],["Harlingen",5318,545],["Heerenveen",5295,597],["Leeuwarden",5315,580],["Ooststellingwerf",5299,626],["Opsterland",5306,613],["Schiermonnikoog",5349,625],["Smallingerland",5311,603],["Terschelling",5340,535],["Vlieland",5325,495],["Weststellingwerf",5287,603],["Assen",5300,656],["Coevorden",5274,672],["Emmen",5275,696],["Hoogeveen",5272,652],["Meppel",5270,619],["Almelo",5234,666],["Borne",5231,675],["Dalfsen",5253,627],["Deventer",5227,624],["Enschede",5222,687],["Haaksbergen",5216,676],["Hardenberg",5259,657],["Hellendoorn",5238,647],["Hengelo (O.)",5227,678],["Kampen",5255,592],["Losser",5230,700],["Noordoostpolder",5271,579],["Oldenzaal",5231,691],["Ommen",5252,647],["Raalte",5238,627],["Staphorst",5264,621],["Tubbergen",5242,678],["Urk",5267,562],["Wierden",5235,656],["Zwolle",5251,612],["Aalten",5193,657],["Apeldoorn",5219,590],["Arnhem",5199,590],["Barneveld",5216,564],["Beuningen",5186,575],["Brummen",5211,611],["Buren",5194,541],["Culemborg",5194,521],["Doesburg",5202,614],["Doetinchem",5197,628],["Druten",5187,561],["Duiven",5195,602],["Ede",5208,575],["Elburg",5242,584],["Epe",5233,597],["Ermelo",5229,565],["West Betuwe",5186,520],["Berg en Dal",5182,592],["Harderwijk",5234,564],["Hattem",5247,605],["Heerde",5240,604],["Heumen",5177,581],["Lochem",5218,635],["Maasdriel",5178,531],["Nijkerk",5221,551],["Nijmegen",5184,583],["Oldebroek",5244,594],["Putten",5224,558],["Renkum",5199,579],["Rheden",5204,604],["Rozendaal",5204,597],["Scherpenzeel",5209,550],["Tiel",5188,540],["Voorst",5221,611],["Wageningen",5197,567],["Westervoort",5196,598],["Winterswijk",5197,673],["Wijchen",5181,570],["Zaltbommel",5179,516],["Zevenaar",5192,607],["Zutphen",5213,623],["Nunspeet",5233,578],["Dronten",5250,571],["Amersfoort",5218,540],["Baarn",5221,527],["De Bilt",5214,516],["Bunnik",5204,522],["Bunschoten",5224,536],["Eemnes",5225,528],["Houten",5200,520],["Leusden",5212,541],["Lopik",5199,495],["Montfoort",5205,494],["Renswoude",5206,553],["Rhenen",5198,555],["Soest",5216,530],["Utrecht",5210,508],["Veenendaal",5202,555],["Woudenberg",5208,543],["Wijk bij Duurstede",5199,533],["IJsselstein",5203,503],["Zeist",5210,526],["Nieuwegein",5203,510],["Aalsmeer",5225,475],["Alkmaar",5260,480],["Amstelveen",5229,485],["Amsterdam",5237,490],["Bergen (NH.)",5267,468],["Beverwijk",5249,465],["Blaricum",5228,526],["Bloemendaal",5235,459],["Castricum",5255,469],["Diemen",5234,499],["Enkhuizen",5272,528],["Haarlem",5238,464],["Haarlemmermeer",5231,468],["Heemskerk",5251,465],["Heemstede",5235,462],["Heiloo",5260,471],["Den Helder",5292,476],["Hilversum",5222,516],["Hoorn",5266,507],["Huizen",5229,523],["Landsmeer",5245,492],["Dijk en Waard",5268,483],["Laren (NH.)",5224,522],["Medemblik",5272,510],["Gooise Meren",5230,515],["Oostzaan",5245,487],["Opmeer",5271,496],["Ouder-Amstel",5229,491],["Purmerend",5255,493],["Schagen",5278,474],["Texel",5308,481],["Uitgeest",5252,474],["Uithoorn",5224,479],["Velsen",5245,464],["Zandvoort",5236,454],["Edam-Volendam",5253,503],["Zaanstad",5247,477],["Alblasserdam",5186,466],["Barendrecht",5185,453],["Krimpenerwaard",5195,473],["Drechterland",5267,517],["Capelle aan den IJssel",5194,459],["Delft",5200,436],["Dordrecht",5179,470],["Gorinchem",5184,498],["Gouda",5201,470],["'s-Gravenhage",5208,429],["Hardinxveld-Giessendam",5183,487],["Hendrik-Ido-Ambacht",5184,464],["Stede Broec",5270,522],["Hillegom",5230,458],["Katwijk",5219,442],["Krimpen aan den IJssel",5192,460],["Leiden",5215,448],["Leiderdorp",5216,454],["Lisse",5226,454],["Maassluis",5192,425],["Nissewaard",5183,427],["Nieuwkoop",5217,479],["Noordwijk",5226,447],["Oegstgeest",5219,448],["Oudewater",5203,486],["Papendrecht",5183,471],["Ridderkerk",5187,460],["Rotterdam",5192,447],["Rijswijk (ZH.)",5203,432],["Schiedam",5193,438],["Sliedrecht",5183,477],["Hoeksche Waard",5177,446],["Albrandswaard",5185,444],["Voorne aan Zee",5187,413],["Vlaardingen",5192,432],["Voorschoten",5212,444],["Waddinxveen",5204,465],["Wassenaar",5214,437],["Woerden",5212,490],["Zoetermeer",5206,449],["Zoeterwoude",5211,451],["Zwijndrecht",5182,461],["Borsele",5143,381],["Goes",5152,384],["West Maas en Waal",5186,551],["Hulst",5131,409],["Kapelle",5148,396],["Middelburg (Z.)",5150,366],["Reimerswaal",5141,414],["Vijfheerenlanden",5193,506],["Terneuzen",5128,383],["Tholen",5156,411],["Veere",5153,356],["Vlissingen",5146,362],["De Ronde Venen",5221,491],["Tytsjerksteradiel",5318,597],["Altena",5177,495],["Asten",5138,578],["Baarle-Nassau",5145,489],["Bergen op Zoom",5150,430],["Best",5152,540],["Boekel",5161,569],["Boxtel",5158,533],["Breda",5158,477],["Deurne",5144,583],["Pekela",5307,697],["Dongen",5164,495],["Eersel",5137,533],["Eindhoven",5145,545],["Etten-Leur",5157,464],["Geertruidenberg",5170,488],["Gilze en Rijen",5155,490],["Goirle",5151,503],["Helmond",5148,565],["'s-Hertogenbosch",5172,534],["Heusden",5171,517],["Hilvarenbeek",5148,515],["Loon op Zand",5164,505],["Nuenen, Gerwen en Nederwetten",5148,556],["Oirschot",5149,530],["Oisterwijk",5155,520],["Oosterhout",5163,486],["Oss",5178,553],["Rucphen",5152,456],["Sint-Michielsgestel",5166,536],["Meierijstad",5159,550],["Someren",5137,570],["Son en Breugel",5152,549],["Steenbergen",5160,432],["Waterland",5244,501],["Tilburg",5157,506],["Maashorst",5169,566],["Valkenswaard",5133,546],["Veldhoven",5141,539],["Vught",5166,526],["Waalre",5139,547],["Waalwijk",5169,501],["Woensdrecht",5141,435],["Zundert",5147,464],["Wormerland",5250,486],["Landgraaf",5091,604],["Beek (L.)",5093,581],["Beesel",5127,607],["Bergen (L.)",5158,610],["Brunssum",5095,597],["Gennep",5169,598],["Heerlen",5090,596],["Kerkrade",5087,606],["Maastricht",5086,570],["Meerssen",5088,576],["Mook en Middelaar",5174,590],["Nederweert",5129,576],["Roermond",5120,600],["Beekdaelen",5095,589],["Simpelveld",5083,599],["Stein (L.)",5097,577],["Vaals",5078,597],["Venlo",5135,615],["Venray",5151,597],["Voerendaal",5088,592],["Weert",5123,568],["Valkenburg aan de Geul",5086,582],["Lelystad",5247,543],["Horst aan de Maas",5145,605],["Oude IJsselstreek",5192,641],["Teylingen",5222,451],["Utrechtse Heuvelrug",5203,539],["Oost Gelre",5200,657],["Koggenland",5264,495],["Lansingerland",5200,450],["Leudal",5124,589],["Maasgouw",5117,588],["Gemert-Bakel",5154,575],["Halderberge",5159,452],["Heeze-Leende",5136,556],["Laarbeek",5153,561],["Het Hogeland",5338,650],["Reusel-De Mierden",5137,514],["Roerdalen",5113,605],["Alphen aan den Rijn",5211,464],["Roosendaal",5151,442],["Schouwen-Duiveland",5168,392],["Aa en Hunze",5302,675],["Borger-Odoorn",5290,688],["Land van Cuijk",5167,585],["De Wolden",5269,635],["Noord-Beveland",5158,377],["Wijdemeren",5223,508],["Noordenveld",5308,642],["Twenterand",5244,663],["Westerveld",5285,631],["Lingewaard",5191,595],["Cranendonck",5128,559],["Steenwijkerland",5274,603],["Moerdijk",5165,454],["Echt-Susteren",5110,592],["Sluis",5134,353],["Drimmelen",5169,475],["Bernheze",5168,551],["Alphen-Chaam",5150,488],["Bergeijk",5131,534],["Bladel",5137,525],["Gulpen-Wittem",5080,590],["Tynaarlo",5309,660],["Midden-Drenthe",5286,654],["Overbetuwe",5192,578],["Hof van Twente",5223,658],["Neder-Betuwe",5192,558],["Rijssen-Holten",5229,644],["Geldrop-Mierlo",5144,559],["Olst-Wijhe",5238,615],["Dinkelland",5237,692],["Westland",5199,422],["Midden-Delfland",5197,431],["Berkelland",5211,658],["Bronckhorst",5205,630],["Sittard-Geleen",5100,583],["Kaag en Braassem",5219,463],["Dantumadiel",5327,598],["Zuidplas",5199,462],["Peel en Maas",5133,600],["Oldambt",5319,707],["Zwartewaterland",5261,606],["Súdwest-Fryslân",5303,555],["Bodegraven-Reeuwijk",5206,477],["Eijsden-Margraten",5082,577],["Stichtse Vecht",5219,501],["Waadhoeke",5322,561],["Hollands Kroon",5283,494],["Leidschendam-Voorburg",5209,441],["Goeree-Overflakkee",5177,408],["Pijnacker-Nootdorp",5201,442],["Molenlanden",5188,487],["Montferland",5191,621],["Amsterdam",5231,503]]};
    // Landschap per meetpunt, in dezelfde volgorde als makeGrid(): 1 = water in de buurt, 2 = groot open water,
    // 4 = zee, 8 = bos, heide of duinen, bij elkaar opgeteld. Bron: CBS Bestand Bodemgebruik 2017 via PDOK, CC BY 4.0.
    // Hoort bij de grenzen in GEO en bij GRID_KM: verander je die, dan moet dit opnieuw berekend worden.
    const TERRAIN = ["8000000008000000000000000000000000000110000000000330000000000000001333000000000000000133300000111000000110010000000110000000000011111000005777000000000000100010770000000000001105777000000000000057777110000000000077755500000000057ff7775500000057ff7777777500577777777","001333300011000333bb333333300100833333333333300000083333333333330000000888333333311011080000008803333331333000000000000833111013330110000000000330000133301100880000077000000333000008808800777000000001111000008877000000001111110007000000000110333075000000010133330775000000100333300f777500000110333000f775000000100000077500000000000007775000000000007775000003333777555033f77777777fff7fffff","000000000000008900000000000000000890000080008800000000010000088000000000010000800000008880000800808800880008000800880008888880000088088000800000880000080880000088888000000880880000888808088888088000080988888808000000800088880008080000880000988008080000888000808000888800880000088000333008000030000110111","1008000080188000000010008000000000800010000000100880880010000888888000801111000008888880000100110000000888000110000000000000800033333100000000000000310008800000003330008000333300333303333000000008800000000808","88800000880000800000000008800080000000080000800808000888800880088880888800080000000088800000000008088880000000000808800000000000880800000000000000000000008800000000","00000000880000000008800000000088000000800000000000800000000800808800000000000000008000000000000880000008888800000880000000888808010888000000888888000108888000008888000811800080000888880009188000888888888800001000000100888888880000188888888800013b88888880003b888888800033bb8888801333888888013188888811008888100088901","1111111100001100000000110001111111110000888110111008888888891110088888888881100888888888800888888800008088800000088800000088008888800089","110001111880110100111088881111111111000008800000000010011000011111000000001110000111110000000111111000001100010101111001","0000000001110000100011111110111980000001110000888880000000100008888800000001000888800000000000088880000000011008888880100001108888800000333088800000333880000333380003333333103333","ff0110ff0101ff000003ff0010003333f001000333333f8111000000033f50000000000033750000000033333770000000337500000033f5000000337700333033777777773777777ff7777ff77f77f777f7777f","1111103001111033011000331110033000300330","1003300333000000fd0100ff0100ff510fd11ff11771ff50fd11","33303009011331100331111311111311110333","33883b083388833bb333","330070000077700000f7500000f7500000775011ffdffff","11110011110001101000010011000011100001010000001000000110000011115000333011f7511333107713333f75f7ff","3333333333b33333333f777ff7333177f33000111110f7001111110001ff033311111117ff1331000110777770001107777001010","333333333333333300001013300011111010111111111111010000011100000000100000110","100000100000000000100000000000000555777000000000005777777777777777757777777777777777777777777775777777777700577777775000005577777750011077777777773311777777757fff7777777777777777777777377777ff7733ff7777377","8088080007b800000008887b88800000808007b80008880000088888007000008000088888080990000000000000888808800888100000000000000880800088333000000000008800888000333300000000080008888833333000001000088333333300000000033111111110319910000111100000111100111","088008880000000008880008000000000880800000080000000880008808000800000008000000011080088808000100111080008808800001111100088880011100008001110000111111","988880800880088888888808888888800000008889808800888000088888889800808888888000888880088988800000888880088888000800880088888800808800000088000088880000880008","001000100881088010800011108808000191100880800881188000800811880008888100800088888800000088080000880808008080000000880008880088088800000888880000098088881889908881800900900","00008810000001100000000000000010000000001000000000000088000008000000000000","b3b893338bb333bb008b3333b000033333300000333bbbbb00803b3b3bb9008803bb3bb0000000133880000003b800000093b30000089333333b3333333330000333000008330000001300000033000033088338"];
    // Soort landschap: [waarde, naam, uitleg op de kaart].
    const LANDS = { water: [1, 'water', 'meren, rivieren en kust'], open: [2, 'open water', 'groot open water en strand'], sea: [4, 'zee', 'kust en zee'], nature: [8, 'natuur', 'bos, heide en duinen'] };
    // Eenheden die vooral bij één soort landschap nodig zijn; de rest geldt voor het hele gebied.
    const LAND_OF = {
        diver_units: 'water', boats: 'water', fire_boat: 'open', water_rescue: 'open', coastal_boat: 'sea', coastal_guard_boat: 'sea', coastal_helicopter: 'sea',
        brush_truck: 'nature', wildfire_command: 'nature', wildfire_equipment: 'nature', handcrew: 'nature', fire_aviation: 'nature',
    };
    // POI's uit de meldingenlijst die bij een landschap horen. Andere POI's kunnen overal voorkomen.
    const POI_LAND = { Meer: 1, Rivier: 1, Sloot: 1, Jachthaven: 1, Pontsteiger: 1, Strand: 2, Strandopgang: 2, Duinen: 8, Bos: 8 };
    // Vliegvelden en vliegbases (OurAirports, publiek domein), zonder zweefvliegvelden.
    const AIRFIELDS = [['Ameland', 53.454, 5.678], ['Schiphol', 52.309, 4.764], ['Budel', 51.255, 5.601], ['Maastricht Aachen', 50.911, 5.769], ['Deelen', 52.061, 5.873], ['Drachten', 53.118, 6.127], ['Eindhoven', 51.450, 5.375], ['Eelde', 53.119, 6.578], ['Gilze-Rijen', 51.567, 4.932], ['Hoogeveen', 52.731, 6.516], ['Hilversum', 52.192, 5.147], ['De Kooy', 52.923, 4.781], ['Lelystad', 52.453, 5.515], ['Leeuwarden', 53.229, 5.761], ['Midden-Zeeland', 51.512, 3.731], ['Oostwold', 53.209, 7.033], ['Rotterdam The Hague', 51.957, 4.437], ['Breda', 51.555, 4.553], ['Stadskanaal', 52.999, 7.023], ['Teuge', 52.243, 6.050], ['Twente', 52.276, 6.889], ['Texel', 53.115, 4.831], ['Volkel', 51.657, 5.708], ['Woensdrecht', 51.449, 4.342]].map(([caption, lat, lon]) => ({ caption, lat, lon }));
    // Deze eenheden zijn alleen nodig bij een vliegveld.
    const AIRPORT = new Set(['arff', 'elw_airport']);
    // Zo ver mag een eenheid hooguit van een melding staan, ook als je een ruimere norm invult.
    const MAX_KM = 60;
    // Gebouwtypen waar een voertuigtype kan staan. Wat hier niet staat, hoort in een brandweerkazerne (0, 17).
    const HOME = { 16: [3, 13, 0, 17], 102: [3, 13], 23: [6], 37: [6], 38: [3, 13, 6], 57: [3, 13, 6], 100: [3, 13, 0], 101: [3, 13, 0],
        22: [5, 18], 25: [5, 18], 59: [5, 18], 46: [5, 18], 60: [5, 18], 98: [5, 18], 99: [5, 18], 119: [5, 18], 108: [5, 18], 109: [5],
        75: [11], 28: [9], 35: [11], 39: [11, 25], 40: [11, 25], 47: [11], 48: [11], 53: [11], 54: [11], 55: [11], 58: [11], 64: [11], 73: [11], 74: [11], 84: [11], 128: [11],
        65: [16], 66: [16], 67: [16], 76: [16], 77: [19], 78: [16, 19], 79: [16, 19], 80: [21], 81: [22], 82: [22], 106: [22], 107: [22], 85: [23], 104: [24], 105: [24],
        110: [25], 111: [25], 112: [25], 113: [25], 114: [25], 115: [25], 116: [25], 117: [25], 118: [25], 158: [28],
        144: [0, 17, 27], 145: [0, 17, 27], 146: [0, 17, 27], 148: [0, 17, 27], 149: [0, 17, 27], 150: [0, 17, 27], 152: [0, 17, 27],
        129: [0], 130: [0], 131: [0], 132: [0], 133: [0], 134: [0], 135: [0], 136: [0], 137: [0], 138: [0], 139: [0], 140: [0], 141: [0], 142: [0], 143: [0], 151: [0], 153: [0], 154: [0], 155: [0], 156: [0], 157: [0], 159: [0], 120: [0], 121: [0], 122: [0], 123: [0] };
    // Uitbreiding die een voertuigtype nodig heeft: [gebouwtypen, naam in het spel, voertuigtypen].
    const EXTENSIONS = [
        [[0, 17], 'Ambulance standplaats', [16]], [[0], 'Team Digitale Verkenning', [129]], [[0], 'Industriële Brandbestrijding', [130, 131, 132, 133]],
        [[0], 'Incidentbestrijding Gevaarlijke Stoffen', [134, 135, 136, 137, 138, 139, 140, 141, 142, 143]],
        [[0, 17], 'Incidentbestrijding spoor', [144, 145, 146, 148, 149, 150, 151, 152]], [[27], 'Haakarmbak parkeerplaats', [149]],
        [[0], 'Rietkapbrandbestrijding', [153, 154]], [[0], 'Veetakels', [155, 156]], [[0], 'Blusrobot', [157, 159]],
        [[0, 17], 'Haakarmbak parkeerplaats', [27, 29, 32, 45, 51, 61]], [[0, 17], 'Waterongevallenbestrijding', [33, 36, 49, 50]],
        [[0, 17], 'Vliegtuigbrandbestrijding', [41, 42, 43, 44]], [[0, 17], 'Schuimblussing', [68, 69, 70]], [[0, 17], 'Signalisatie', [83]],
        [[0, 17], 'Natuurbrandbestrijding', [86, 87, 88, 89]], [[0, 17], 'Urban Search and Rescue', [92, 93, 94, 95, 96, 97]],
        [[0, 17], 'Specialisme Technische Hulpverlening', [90, 91]], [[0, 3, 13], 'Grootschalige Geneeskundige Bijstand', [100, 101]],
        [[0], 'Verzorgingseenheid', [120, 121]], [[0], 'Arbeidshygiëne', [122, 123]],
        [[5, 18], 'LE - Dienst Infrastructuur', [98, 99]], [[5, 18], 'Berger-K', [108]], [[5], 'Berger-G', [109]], [[5, 18], 'Team Explosieven Veiligheid', [119]],
        [[11], 'Drone Team Politie', [128]], [[11, 25], 'Mobiele Eenheid, Sectie', [39, 40]], [[11], 'Hondenbrigade', [47, 48]],
        [[11], 'Arrestatieteam', [53, 54, 55]], [[11], 'Arrestantenvervoer', [58]], [[11], 'Mobiele Eenheid, Aanhoudingseenheid', [64]],
        [[11], 'Bereden Brigade', [73, 74, 75]], [[11], 'Waterwerper Uitbreiding', [84]], [[16], 'Boten', [78, 79]], [[21], 'SAR Helikopter Hangar', [80]],
        [[22], 'Berger-K', [106]], [[22], 'Berger-G', [107]], [[24], 'Berger-G', [105]],
        [[25], 'Explosieven Opruimingsdienst Defensie', [113, 114, 115, 116]], [[25], 'Defensie Duikgroep', [117, 118]],
    ];
    // Voorwaarde uit de meldingenlijst: [gebouwtypen die meetellen] of namen van uitbreidingen.
    const PREREQ = {
        fire_stations: [0], police_stations: [5], rescue_stations: [3, 'Ambulance standplaats'], bereitschaftspolizei: [11], police_helicopter_stations: [9],
        water_rescue_2: [16], fire_boat_docks: [28], coastal_rescue_count: [19], fire_aviation_count: [23], military_police: [25],
        coastal_rescue_small_count: ['Boten'], coastal_helicopter_count: ['SAR Helikopter Hangar', 'Extra SAR Helikopter Hangar'],
        fire_support_count: ['Schuimblussing'], brush_extension: ['Natuurbrandbestrijding'], drone_police: ['Drone Team Politie'], drone_fire: ['Team Digitale Verkenning'],
        thatched_fire: ['Rietkapbrandbestrijding'], livestock_fire: ['Veetakels'], fire_extinguisher_robot: ['Blusrobot'],
        industrial_response_fire: ['Industriële Brandbestrijding'], hazard_response_fire: ['Incidentbestrijding Gevaarlijke Stoffen'],
        railway: [27, 'Incidentbestrijding spoor'], railway_fire: ['Incidentbestrijding spoor'], airport: ['Vliegtuigbrandbestrijding'],
        wasserrettung: ['Waterongevallenbestrijding'], disaster_response_count: ['Specialisme Technische Hulpverlening'], search_and_rescue: ['Urban Search and Rescue'],
        technical_aid: [22, 'Signalisatie'], traffic_police: ['LE - Dienst Infrastructuur'], tow_trucks: [24, 'Berger-K'], tow_trucks_large: ['Berger-G'],
        hondengeleider: ['Hondenbrigade'], riot_unit_count: ['Mobiele Eenheid, Sectie', 'Mobiele Eenheid, 2e Sectie'], police_horse: ['Bereden Brigade'],
        prisoner_transport_count: ['Arrestantenvervoer'], detention_unit_count: ['Mobiele Eenheid, Aanhoudingseenheid'], water_cannon: ['Waterwerper Uitbreiding'], at: ['Arrestatieteam'],
        care_service: ['Verzorgingseenheid'], clean_service: ['Arbeidshygiëne'], mass_casualty_count: ['Grootschalige Geneeskundige Bijstand'],
        bomb_disposal_count: ['Explosieven Opruimingsdienst Defensie'], bomb_disposal_patrol: ['Team Explosieven Veiligheid'], bomb_disposal_diver: ['Defensie Duikgroep'],
    };
    // Standaardnorm per groep: [naam, afstand in km (hemelsbreed), aantal zware meldingen tegelijk].
    const TIERS = { basis: ['Basis', 10, 3], steun: ['Ondersteuning', 20, 2], specialist: ['Specialist', 40, 1], landelijk: ['Bovenregionaal', MAX_KM, 1] };
    // Eenheid: [sleutel, naam, groep, voertuigtypen, eisen uit de meldingenlijst (standaard de sleutel)].
    // Een voertuig dat twee taken aankan (zoals de TS-HV) telt bij beide mee.
    const UNITS = [
        ['firetrucks', 'Tankautospuit', 'basis', [1, 6, 7, 8, 9, 17, 12, 14, 15, 62, 50, 133, 0]],
        ['ambulances', 'Ambulance', 'basis', [16, 102]],
        ['police_cars', 'Noodhulp politie', 'basis', [22, 25, 59, 75]],
        ['battalion_chief_vehicles', 'OvD Brandweer', 'steun', [3]],
        ['platform_trucks', 'Redvoertuig', 'steun', [2, 18]],
        ['heavy_rescue_vehicles', 'Hulpverleningsvoertuig', 'steun', [4, 51, 62]],
        ['water_tankers', 'Slangen- of watertankwagen', 'steun', [10, 29, 34, 61]],
        ['mobile_air_vehicles', 'Adembeschermingsvoertuig', 'steun', [5, 27]],
        ['ovdp', 'OvD Politie', 'steun', [35]],
        ['ovdg', 'OvD Geneeskunde', 'steun', [38, 57]],
        ['mobile_command_vehicles', 'HOvD Brandweer', 'specialist', [19]],
        ['elw3', 'Commandovoertuig', 'specialist', [31, 32]],
        ['hazmat_vehicles', 'Adviseur Gevaarlijke Stoffen', 'specialist', [24]],
        ['gwmess', 'Verkenningseenheid Brandweer', 'specialist', [11]],
        ['spokesman', 'Voorlichter', 'specialist', [56]],
        ['foam', 'Schuimblusvoertuig', 'specialist', [68, 69, 70]],
        ['brush_truck', 'Tankautospuit natuurbrand', 'specialist', [12, 14, 15]],
        ['wildfire_command', 'Landelijk adviseur natuurbrand', 'landelijk', [87]],
        ['wildfire_equipment', 'Uitrusting natuurbrand', 'landelijk', [88, 89]],
        ['handcrew', 'Handcrew', 'landelijk', [86]],
        ['diver_units', 'Waterongevallenvoertuig', 'specialist', [33, 49, 50]],
        ['boats', 'Boot (WOA of BA-RB)', 'specialist', [36, 67]],
        ['water_rescue', 'Strandvoertuig', 'specialist', [65, 66, 76]],
        ['drone_fire', 'Team Digitale Verkenning', 'specialist', [129]],
        ['thatched_firefighting', 'Rietdakbrandbestrijding', 'specialist', [153, 154]],
        ['livestock_hoist', 'Veetakel', 'specialist', [155, 156]],
        ['fire_extinguisher_robot', 'Blusrobot', 'landelijk', [157, 159]],
        ['industrial_response_engine', 'Industrieel blusvoertuig', 'landelijk', [130, 131, 132]],
        ['industrial_response_fire_engine', 'TS industriële brand', 'landelijk', [133]],
        ['hazard_response_suits', 'Gaspakken', 'specialist', [136, 137]],
        ['hazard_response_material', 'Gevaarlijke stoffen', 'specialist', [134, 135]],
        ['hazard_response_disinfection', 'Basisontsmetting', 'specialist', [138, 139, 140]],
        ['hazard_response_disinfection_large', 'Grootschalige ontsmetting', 'landelijk', [141, 142, 143]],
        ['railway_fire_engine', 'Incidentenbestrijding spoor', 'specialist', [144, 152]],
        ['railway_elw', 'OvD Spoor', 'specialist', [145]],
        ['railway_recovery', 'VW-VZ-ICB', 'landelijk', [146]],
        ['railway_material', 'GM-ICB', 'landelijk', [148]],
        ['railway_fire_equipment_container', 'HSH-ICB of VW-HS', 'landelijk', [149, 150]],
        ['railway_electric_response', 'BM-VTHS', 'landelijk', [151]],
        ['arff', 'Crashtender', 'landelijk', [41, 42, 43]],
        ['elw_airport', 'Airport Fire Officer', 'landelijk', [44]],
        ['disaster_response', 'TS-STH', 'landelijk', [90]],
        ['disaster_response_equipment', 'HVH-STH', 'landelijk', [91]],
        ['search_and_rescue', 'USAR', 'landelijk', [92, 95, 96]],
        ['search_and_rescue_engine', 'TS-USAR', 'landelijk', [93]],
        ['search_and_rescue_equipment', 'VW-USAR', 'landelijk', [94]],
        ['rescue_dog_units', 'Speurhonden', 'landelijk', [97]],
        ['care_service_command', 'Pelotonscommandant logistiek', 'specialist', [124]],
        ['care_service', 'Verzorgingseenheid', 'specialist', [120, 121]],
        ['clean_service', 'Arbeidshygiëne', 'specialist', [122, 123]],
        ['mmt', 'MMT', 'specialist', [23, 37]],
        ['mass_casualty', 'Noodhulpteam (NHT)', 'specialist', [101]],
        ['mass_casualty_advanced', 'GGB', 'specialist', [100]],
        ['hondengeleider', 'Hondengeleider', 'specialist', [47, 48]],
        ['bike_police', 'Biketeam', 'specialist', [60]],
        ['police_motorcycle', 'Motoragent', 'specialist', [46]],
        ['traffic_patrol', 'SIV of motoragent', 'specialist', [46, 98]],
        ['traffic_inspector', 'Verkeersongevallenanalyse', 'specialist', [99]],
        ['gefkw', 'Arrestantenvervoer', 'specialist', [58]],
        ['grukw', 'ME-groepsvoertuig', 'specialist', [40]],
        ['lebefkw', 'ME-commandovoertuig', 'specialist', [39]],
        ['police_horse', 'Bereden Brigade', 'landelijk', [73, 74]],
        ['detention_unit', 'ME-aanhoudingseenheid', 'landelijk', [64]],
        ['wasserwerfer', 'Waterwerper', 'landelijk', [84]],
        ['drone_police', 'Drone Team Politie', 'landelijk', [128]],
        ['police_helicopters', 'Politiehelikopter', 'landelijk', [28]],
        ['at_c', 'AT-commandant', 'landelijk', [53]],
        ['at_o', 'AT-operator', 'landelijk', [54]],
        ['at_m', 'AT-materiaalwagen', 'landelijk', [55]],
        ['traffic_unit', 'Signalisatie en weginspecteur', 'specialist', [81, 82, 83]],
        ['car_carrier', 'Berger klein', 'specialist', [104, 106, 108]],
        ['car_carrier_large', 'Berger groot', 'specialist', [105, 107, 109]],
        ['military_police', 'Marechaussee', 'landelijk', [110, 111, 112]],
        ['bomb_disposal', 'EOD', 'landelijk', [113, 114, 115]],
        ['bomb_disposal_dogs', 'Explosievenhonden', 'landelijk', [116]],
        ['bomb_disposal_patrol', 'Team Explosieven Veiligheid', 'landelijk', [119]],
        ['bomb_disposal_diver', 'Explosievenduikers', 'landelijk', [117]],
        ['bomb_disposal_boat', 'Boot Defensie Duikgroep', 'landelijk', [118]],
        ['fire_aviation', 'Blushelikopter', 'landelijk', [85]],
        ['fire_boat', 'Blusboot', 'landelijk', [158]],
        ['coastal_boat', 'Reddingboot (RB-K of RB-G)', 'landelijk', [78, 79]],
        ['coastal_guard_boat', 'Kustwachtboot', 'landelijk', [77]],
        ['coastal_helicopter', 'SAR-helikopter', 'landelijk', [80]],
    ].map(([key, name, tier, types]) => ({ key, name, tier, types }));
    // Gebouwen die op zichzelf dekking geven: [sleutel, naam, afstand in km, gebouwtypen, uitbreiding die ook telt].
    const PLACES = [
        ['b:fire', 'Brandweerkazerne', 10, [0, 17]], ['b:police', 'Politiebureau', 10, [5, 18]],
        ['b:rescue', 'Ambulancepost', 10, [3, 13], 'Ambulance standplaats'], ['b:hospital', 'Ziekenhuis', 25, [2]],
        ['b:cells', 'Politiecellen', 25, [12], 'Gevangeniscel'],
    ].map(([key, name, km, homes, ext]) => ({ key, name, tier: 'gebouw', km, homes, ext, types: [] }));
    const ALL_UNITS = [...PLACES, ...UNITS];

    // ---------- Dekking: rekenen ----------

    const COVER_TARGET = 0.9;
    const KM_LAT = 111.2;
    const KM_LON = 111.32 * Math.cos((52.2 * Math.PI) / 180);
    const kmBetween = (a, b) => Math.hypot((a.lat - b.lat) * KM_LAT, (a.lon - b.lon) * KM_LON);
    const REGIONS = GEO.r.map(([name, rings], index) => {
        const decoded = rings.map(flat => {
            let x = flat[0], y = flat[1];
            const ring = [{ lon: x / 1000, lat: y / 1000 }];
            for (let i = 2; i < flat.length; i += 2) {
                x += flat[i];
                y += flat[i + 1];
                ring.push({ lon: x / 1000, lat: y / 1000 });
            }
            return ring;
        });
        const all = decoded.flat();
        const range = key => [Math.min(...all.map(p => p[key])), Math.max(...all.map(p => p[key]))];
        return { index, name, rings: decoded, lat: range('lat'), lon: range('lon'), points: [] };
    });
    const TOWNS = GEO.g.map(([name, lat, lon]) => ({ name, lat: lat / 100, lon: lon / 100 }));
    const inRegion = (p, r) => {
        if (p.lat < r.lat[0] || p.lat > r.lat[1] || p.lon < r.lon[0] || p.lon > r.lon[1]) return false;
        let inside = false;
        r.rings.forEach(ring => ring.forEach((a, i) => {
            const b = ring[i ? i - 1 : ring.length - 1];
            if (a.lat > p.lat !== b.lat > p.lat && p.lon < ((b.lon - a.lon) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lon) inside = !inside;
        }));
        return inside;
    };
    // Afstand in km tot de grens van een regio.
    const kmToBorder = (p, r) => Math.min(...r.rings.flatMap(ring => ring.map((a, i) => {
        const b = ring[i ? i - 1 : ring.length - 1];
        const [dx, dy] = [(b.lon - a.lon) * KM_LON, (b.lat - a.lat) * KM_LAT];
        const [px, py] = [(p.lon - a.lon) * KM_LON, (p.lat - a.lat) * KM_LAT];
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(px - t * dx, py - t * dy);
    })));
    // Meetpunten: elke 3 km één, alleen op land binnen een regio. Eén keer berekenen.
    const GRID_KM = 3;
    let gridReady = false;
    const makeGrid = () => {
        if (gridReady) return;
        gridReady = true;
        for (let lat = 50.74; lat < 53.6; lat += GRID_KM / KM_LAT)
            for (let lon = 3.3; lon < 7.3; lon += GRID_KM / KM_LON) {
                const p = { lat, lon };
                const region = REGIONS.find(r => inRegion(p, r));
                if (!region) continue;
                p.land = parseInt(TERRAIN[region.index][region.points.length] ?? '0', 16);
                region.points.push(p);
            }
        REGIONS.forEach(r => {
            const mean = key => r.points.reduce((sum, p) => sum + p[key], 0) / r.points.length;
            r.center = { lat: mean('lat'), lon: mean('lon') };
            r.land = Object.fromEntries(Object.entries(LANDS).map(([key, [bit]]) => [key, r.points.filter(p => p.land & bit)]));
            // Een enkel meetpunt aan de rand telt niet als landschap van de regio.
            r.lands = Object.entries(LANDS).reduce((sum, [key, [bit]]) => sum + (r.land[key].length >= r.points.length * 0.02 ? bit : 0), 0);
        });
    };
    const regionOf = p => {
        const hit = REGIONS.find(r => inRegion(p, r));
        if (hit) return hit;
        // Posten aan het water vallen soms net buiten de vereenvoudigde grens.
        const near = REGIONS.map(r => ({ r, km: kmToBorder(p, r) })).sort((a, b) => a.km - b.km)[0];
        return near.km <= 15 ? near.r : null;
    };
    const townNear = p => TOWNS.reduce((best, t) => (kmBetween(p, t) < kmBetween(p, best) ? t : best));

    // "Meldkamer Noord-Oost Gelderland" en "Noord- en Oost-Gelderland" horen bij elkaar.
    const regionKey = text => clean(text).toLowerCase().replace(/veiligheidsregio|meldkamer|\ben\b|\bvr\b/g, '').replace(/[^\p{L}]/gu, '');
    const dispatchRegion = d => {
        const chosen = load('coverage').dispatch?.[d.id];
        if (chosen !== undefined) return REGIONS.find(r => r.name === chosen) ?? null;
        const key = regionKey(d.caption);
        return key ? REGIONS.find(r => regionKey(r.name) === key) ?? null : null;
    };

    const landOf = unit => (LAND_OF[unit.key] ? LANDS[LAND_OF[unit.key]] : null);
    const placesOf = m => (m.place_array ?? []).filter(Boolean);
    let airfields = null;
    // Vliegvelden in de regio, plus je eigen vliegveld-POI's.
    const airportsIn = region => {
        airfields ??= AIRFIELDS.map(p => ({ ...p, region: regionOf(p) }));
        return [...airfields.filter(p => p.region === region), ...region.pois.filter(p => p.caption.startsWith('Vliegveld'))];
    };
    const pointsFor = (region, unit) => {
        if (AIRPORT.has(unit.key)) return airportsIn(region);
        const land = landOf(unit);
        if (!land) return region.points;
        // Geen landschap van betekenis, maar wel een POI die erbij hoort: dan telt die plek.
        return region.lands & land[0] ? region.land[LAND_OF[unit.key]] : region.pois.filter(p => POI_LAND[p.caption] & land[0]);
    };
    const lacksText = unit => (AIRPORT.has(unit.key) ? 'vliegveld' : landOf(unit)?.[1] ?? '');
    // Veel water of natuur in de regio: reken op meer meldingen tegelijk.
    const landFactor = (region, unit) => (landOf(unit) && pointsFor(region, unit).length >= region.points.length * 0.3 ? 2 : 1);
    // Eigen POI's zijn er maar beperkt. Daarom telt een melding met een POI overal mee waar het landschap past,
    // ook zonder eigen POI: Dekking gaat over heel Nederland, en je eigen POI's komen er alleen bij.
    const fitsPlace = (m, region) => {
        const places = placesOf(m);
        if (!places.length || m.additional?.allow_without_poi || region.pois.some(p => places.includes(p.caption))) return true;
        return places.some(p => (p.startsWith('Vliegveld') ? airportsIn(region).length : !(p in POI_LAND) || region.lands & POI_LAND[p]));
    };

    const normOf = unit => {
        const own = load('coverage').norms?.[unit.key] ?? {};
        const [, km, times] = TIERS[unit.tier] ?? ['', unit.km, 1];
        return { km: Math.min(MAX_KM, own.km ?? km), times: own.times ?? times, off: !!own.off };
    };

    // Hoeveel eenheden vraagt deze melding? 0 = geen.
    const demandOf = (m, unit) => {
        const extra = m.additional ?? {};
        const need = +m.requirements?.[unit.key] || 0;
        if (unit.key === 'ambulances') return Math.max(need, +extra.possible_patient || 0);
        if (unit.key === 'mmt') return m.chances?.nef ? 1 : 0;
        if (unit.key === 'ovdg') return m.requirements?.mass_casualty || m.requirements?.mass_casualty_advanced ? 1 : 0;
        if (unit.key === 'handcrew') return m.requirements?.personnel_educations?.wildfire ? 1 : 0;
        if (unit.key === 'care_service') return extra.care_includes_staff_members ? 1 : 0;
        if (unit.key === 'clean_service') return m.prerequisites?.clean_service ? 1 : 0;
        // Het spel telt hier paarden en geen voertuigen: dan alleen of je de eenheid hebt.
        if (unit.key === 'police_horse') return need ? 1 : 0;
        return need;
    };

    const extensionFor = (type, home) => EXTENSIONS.find(([homes, , types]) => homes.includes(home) && types.includes(type))?.[1] ?? null;

    let cover = null;
    // ---------- Parkeerplaatsen ----------
    // Elk gebouw heeft één plek, plus één per niveau. Een uitbreiding kan plekken geven die alleen voor bepaalde
    // voertuigen zijn. De aantallen komen uit LSS-Manager V.4 en zijn voor de meeste typen in het spel nagekeken.
    const MAX_LEVEL = { 0: 24, 3: 19, 5: 19, 6: 3, 9: 3, 11: 0, 13: 5, 16: 20, 17: 5, 18: 5, 19: 20, 21: 0, 22: 10, 23: 10, 24: 5, 25: 14, 27: 19, 28: 1 };
    // Haakarmbakken tellen niet mee voor het maximum van het gebouw: ze staan op hun eigen plekken.
    const BOXES = [27, 29, 32, 45, 51, 61, 69, 89, 91];
    const times = (n, list) => Array.from({ length: n }, () => list);
    // [gebouwtypen, uitbreiding, gereserveerde plekken, hoe vaak je die uitbreiding kunt bouwen].
    const LOTS = [
        [[0], 'Haakarmbak parkeerplaats', [BOXES], 10], [[17], 'Haakarmbak parkeerplaats', [BOXES], 2], [[27], 'Haakarmbak parkeerplaats', [[149]], 5],
        [[0], 'Team Digitale Verkenning', [[129]]], [[0], 'Industriële Brandbestrijding', [[130, 131, 132, 133]]],
        [[0], 'Incidentbestrijding Gevaarlijke Stoffen', times(4, [134, 135, 136, 137, 138, 139, 140, 141, 142, 143])],
        [[0], 'Incidentbestrijding spoor', times(5, [144, 145, 146, 147, 148, 149, 150, 151, 152])],
        [[0], 'Rietkapbrandbestrijding', [[153, 154]]], [[0], 'Veetakels', [[155, 156]]], [[0], 'Blusrobot', [[157, 159]]],
        [[0, 17], 'Signalisatie', [[83]]], [[0, 17], 'Verzorgingseenheid', [[120]]], [[0, 17], 'Arbeidshygiëne', [[122]]],
        [[0, 3, 13], 'Grootschalige Geneeskundige Bijstand', [[100], [101]]],
        [[5, 18], 'Berger-K', [[108]]], [[5], 'Berger-G', [[109]]], [[5], 'Team Explosieven Veiligheid', [[119]]],
        [[11], '2e OvD-P', [[35]]], [[11], 'Drone Team Politie', [[128]]], [[11, 25], 'Mobiele Eenheid, Sectie', [[39], [40], [40], [40]]], [[11], 'Mobiele Eenheid, 2e Sectie', times(3, [40])],
        [[11], 'Hondenbrigade', [[47], [47], [48], [48]]], [[11], 'Arrestatieteam', [[53], [54], [54], [54], [54], [55]]], [[11], 'Arrestantenvervoer', [[58], [58]]],
        [[11], 'Mobiele Eenheid, Aanhoudingseenheid', [[64]]], [[11], 'Bereden Brigade', [[75], [75], [75], [73, 74], [73, 74], [73, 74]]], [[11], 'Waterwerper Uitbreiding', [[84], [84]]],
        [[21], 'SAR Helikopter Hangar', [[80]]], [[21], 'Extra SAR Helikopter Hangar', [[80]], 2],
        [[22], 'Berger-K', [[106]]], [[22], 'Berger-G', [[107]]], [[24], 'Berger-G', [[105]]], [[25], 'Defensie Duikgroep', times(2, [117, 118])],
    ];
    // Tien algemene plekken erbij; één per tien gebouwen van die soort.
    const BIG = { 0: 'Grote brandweerkazerne', 3: 'Grote ambulancepost', 5: 'Groot politiebureau' };
    // Uitbreiding die pas kan na een andere uitbreiding, per gebouwtype.
    const AFTER = { 0: { 'Grootschalige Geneeskundige Bijstand': 'Ambulance standplaats' }, 5: { 'Berger-G': 'Berger-K' }, 11: { 'Mobiele Eenheid, 2e Sectie': 'Mobiele Eenheid, Sectie' },
        21: { 'Extra SAR Helikopter Hangar': 'SAR Helikopter Hangar' }, 22: { 'Berger-G': 'Berger-K' } };
    // Een nieuw gebouw krijgt dit voertuig erbij, en dat staat dan op de eerste plek.
    const START = { 0: [0, 1, 6, 7, 8, 9, 12, 14, 15, 17], 17: [0, 1, 6, 7, 8, 9, 12, 14, 15, 17], 3: [16], 13: [16], 5: [22], 18: [22], 11: [35] };
    const lotsOf = (home, name) => LOTS.find(([homes, caption]) => caption === name && homes.includes(home));
    const isBox = (type, home) => (home === 27 ? type === 149 : BOXES.includes(type));

    // Vrije plekken in een gebouw: algemeen (free) en gereserveerd (slots). Alle voertuigen tellen mee, ook op status 6.
    const roomOf = post => {
        const names = post.built;
        const room = { level: post.level, free: 1 + post.level - (post.home === 21 ? 1 : 0), slots: [], names: [...names] };
        names.forEach(name => {
            if (name === BIG[post.home]) room.free += 10;
            room.slots.push(...(lotsOf(post.home, name)?.[2] ?? []));
        });
        post.stock.forEach((n, type) => {
            for (let i = 0; i < n; i++) {
                const slot = room.slots.findIndex(s => s.includes(type));
                if (slot >= 0) room.slots.splice(slot, 1);
                else if (!isBox(type, post.home)) room.free--;
            }
        });
        return room;
    };
    // Wat is er nodig om dit voertuig hier te zetten? Geeft { type, needs, cost }, of null als het niet kan.
    const RANK = { level: 1, on: 2, wait: 2, build: 3 };
    const placeIn = (host, type, mayBuildBig) => {
        const { home, room } = host;
        if (room.start) return room.start.includes(type) ? { type, needs: [], cost: 0, start: true } : placeIn({ ...host, room: { ...room, start: null, free: 0 } }, type, mayBuildBig);
        const needs = [];
        const add = name => {
            if (host.todo.has(name)) {
                // Hoort al bij een eerdere stap voor dit gebouw: wel tonen, niet nog eens rekenen.
                if (!needs.some(x => x.name === name)) needs.push({ ...host.todo.get(name), done: true });
                return;
            }
            if (host.ext.has(name) || needs.some(x => x.name === name)) return;
            if (AFTER[home]?.[name]) add(AFTER[home][name]);
            needs.push({ kind: host.built.includes(name) ? 'on' : host.planned.has(name) ? 'wait' : 'build', name });
        };
        const needed = extensionFor(type, home);
        if (needed) add(needed);
        const fresh = () => needs.filter(x => !x.done && x.kind !== 'on' && x.kind !== 'level').flatMap(x => lotsOf(home, x.name)?.[2] ?? []);
        const fits = s => s.includes(type);
        if (!room.slots.some(fits) && !fresh().some(fits) && (isBox(type, home) || room.free < 1)) {
            const lot = LOTS.find(([homes, name, slots, max = 1]) => homes.includes(home) && slots.some(fits)
                && [...room.names, ...host.pending].filter(x => x === name).length < max);
            if (!isBox(type, home) && room.level < (MAX_LEVEL[home] ?? 0)) needs.push({ kind: 'level', level: room.level + 1 });
            else if (lot) {
                if (AFTER[home]?.[lot[1]]) add(AFTER[home][lot[1]]);
                needs.push({ kind: 'build', name: lot[1] });
            } else if (!isBox(type, home) && BIG[home] && mayBuildBig() && ![...room.names, ...host.pending].includes(BIG[home])) needs.push({ kind: 'build', name: BIG[home] });
            else return null;
        }
        return { type, needs, cost: needs.reduce((sum, x) => sum + (x.done ? 0 : RANK[x.kind]), 0) };
    };
    // Reken de plek als bezet, zodat een volgende suggestie die niet nog eens gebruikt.
    const takePlace = (host, { type, needs, start }) => {
        const { room } = host;
        if (room.start) {
            room.start = null;
            room.free = 0;
            if (start) return;
        }
        needs.filter(x => !x.done).forEach(x => {
            if (x.kind === 'level') {
                room.level = x.level;
                room.free++;
                return;
            }
            host.ext.add(x.name);
            host.todo.set(x.name, x);
            if (x.kind === 'on') return;
            room.names.push(x.name);
            if (x.kind === 'wait') host.pending.splice(host.pending.indexOf(x.name), 1);
            if (x.name === BIG[host.home]) room.free += 10;
            room.slots.push(...(lotsOf(host.home, x.name)?.[2] ?? []));
        });
        const slot = room.slots.findIndex(s => s.includes(type));
        if (slot >= 0) room.slots.splice(slot, 1);
        else room.free--;
    };

    const coverModel = () => {
        if (cover) return cover;
        makeGrid();
        const names = new Map(buildings.map(b => [b.id, b.caption]));
        const posts = buildings.filter(b => b.building_type !== 1 && b.building_type !== 10).map(b => ({
            id: b.id, name: b.caption, lat: +b.latitude, lon: +b.longitude,
            home: b.small_building ? (SMALL[b.building_type] ?? b.building_type) : b.building_type,
            raw: b.building_type, enabled: b.enabled !== false, dispatch: b.leitstelle_building_id,
            dispatchName: names.get(b.leitstelle_building_id) ?? 'Geen meldkamer',
            ext: new Set((b.extensions ?? []).filter(e => e.available !== false && e.enabled !== false).map(e => e.caption)),
            planned: new Set((b.extensions ?? []).map(e => e.caption)),
            level: b.level ?? 0, stock: new Map(),
            built: (b.extensions ?? []).filter(e => e.available !== false).map(e => e.caption),
            pending: (b.extensions ?? []).filter(e => e.available === false).map(e => e.caption),
            spawns: Array.isArray(b.generates_mission_categories) ? b.generates_mission_categories : null,
            types: new Map(), waiting: new Map(),
        })).filter(p => isFinite(p.lat) && isFinite(p.lon));
        const byId = new Map(posts.map(p => [p.id, p]));
        const owned = new Map();
        vehicles.forEach(v => {
            const post = byId.get(v.building_id);
            if (!post) return;
            post.stock.set(v.vehicle_type, (post.stock.get(v.vehicle_type) ?? 0) + 1);
            // Status 6 of een uitgeschakeld gebouw: het voertuig geeft nu geen dekking.
            const list = v.fms_real === STATUS_UIT_DIENST || !post.enabled ? post.waiting : post.types;
            list.set(v.vehicle_type, (list.get(v.vehicle_type) ?? 0) + 1);
            owned.set(v.vehicle_type, (owned.get(v.vehicle_type) ?? 0) + 1);
        });
        posts.forEach(p => (p.region = regionOf(p)));
        const amount = (map, unit) => unit.types.reduce((sum, t) => sum + (map.get(t) ?? 0), 0);
        const unitAt = new Map(ALL_UNITS.map(u => [u.key, posts.map(post => ({
            post,
            n: u.homes ? +(post.enabled && (u.homes.includes(post.home) || (!!u.ext && post.ext.has(u.ext)))) : amount(post.types, u),
            waiting: u.homes ? +(!post.enabled && u.homes.includes(post.home)) : amount(post.waiting, u),
        })).filter(x => x.n || x.waiting)]));

        // Welke meldingen kunnen er met deze gebouwen en uitbreidingen komen?
        const active = posts.filter(p => p.enabled);
        const prereqCount = key => active.reduce((sum, p) =>
            sum + PREREQ[key].filter(x => (typeof x === 'number' ? p.raw === x : p.ext.has(x))).length, 0);
        const counts = Object.fromEntries(Object.keys(PREREQ).map(k => [k, prereqCount(k)]));
        const list = (missions ?? []).filter(m => !String(m.id).includes('/') && period(m, Date.now()).order < 2).map(m => {
            const lacking = Object.entries(m.prerequisites ?? {}).filter(([k, n]) => k in counts && +n > counts[k]);
            const max = m.prerequisites?.max_police_stations;
            return { m, lacking, possible: !lacking.length && !(max && counts.police_stations > max) };
        });
        const possible = list.filter(x => x.possible).map(x => x.m);
        const spawnAt = (m, p) => {
            const main = m.prerequisites?.main_building;
            if (main !== undefined && main >= 0 && p.raw !== main) return false;
            return !p.spawns || !m.mission_categories?.length || m.mission_categories.some(c => p.spawns.includes(c));
        };
        // Per eenheid: aandeel meldingen dat erom vraagt, en het aantal dat 9 van de 10 van die meldingen dekt.
        const demandFor = found => new Map(ALL_UNITS.map(u => {
            if (u.homes) return [u.key, { share: 1, typical: 1, top: 1, asks: 0 }];
            const asks = found.map(m => demandOf(m, u)).filter(n => n > 0).sort((a, b) => a - b);
            return [u.key, { share: found.length ? asks.length / found.length : 0, asks: asks.length, typical: asks[Math.ceil(asks.length * 0.9) - 1] ?? 0, top: asks.at(-1) ?? 0 }];
        }));

        // Je eigen POI's per regio, en per eenheid de POI's waar meldingen om die eenheid kunnen vragen.
        const placed = (pois ?? []).map(p => ({ ...p, region: regionOf(p) }));
        REGIONS.forEach(r => (r.pois = placed.filter(p => p.region === r)));
        const placesFor = new Map(ALL_UNITS.map(u => [u.key, new Set(u.homes ? [] : possible.filter(m => demandOf(m, u) > 0).flatMap(placesOf))]));

        const regions = REGIONS.map(region => {
            const own = posts.filter(p => p.region === region);
            const spawners = own.filter(p => p.enabled);
            const found = possible.filter(m => fitsPlace(m, region) && (!spawners.length || spawners.some(p => spawnAt(m, p))));
            const demand = demandFor(found);
            const units = ALL_UNITS.map(unit => {
                const norm = normOf(unit);
                const d = demand.get(unit.key);
                const at = unitAt.get(unit.key);
                const near = at.filter(x => x.n && x.post.lat > region.lat[0] - norm.km / KM_LAT && x.post.lat < region.lat[1] + norm.km / KM_LAT);
                const area = pointsFor(region, unit);
                const covered = area.filter(p => near.some(x => kmBetween(p, x.post) <= norm.km)).length;
                // Het hele gebied moet binnen de uiterste afstand liggen, niet alleen 90%.
                const spots = region.pois.filter(p => placesFor.get(unit.key).has(p.caption));
                const reached = spots.filter(p => near.some(x => kmBetween(p, x.post) <= norm.km)).length;
                const tooFar = list => list.filter(p => !at.some(x => x.n && kmBetween(p, x.post) <= MAX_KM)).length;
                const far = tooFar(area) / (area.length || 1);
                const spotsOk = reached >= spots.length * COVER_TARGET && !tooFar(spots);
                // Bovenregionale eenheden mogen ook van buiten de regio komen.
                const counts = x => (unit.tier === 'landelijk' ? kmBetween(x.post, region.center) <= norm.km : x.post.region === region);
                const have = at.filter(counts).reduce((sum, x) => sum + x.n, 0);
                const waiting = at.filter(counts).reduce((sum, x) => sum + x.waiting, 0);
                const need = unit.homes ? 1 : Math.ceil(d.typical * norm.times * landFactor(region, unit));
                const pct = area.length ? covered / area.length : 0;
                const level = norm.off || !area.length || (!unit.homes && !d.asks) ? 'free'
                    : pct >= COVER_TARGET && !far && spotsOk && have >= need ? 'ok'
                    : !have && pct < 0.05 ? 'none' : 'short';
                return { unit, norm, demand: d, area, spots, reached, pct, far, have, waiting, need, level, missing: unit.homes ? 0 : Math.max(0, need - have) };
            });
            const judged = units.filter(u => u.level !== 'free');
            return { region, posts: own, missions: found.length, units, judged: judged.length, ok: judged.filter(u => u.level === 'ok').length, none: judged.filter(u => u.level === 'none').length };
        });
        cover = { posts, regions, unitAt, owned, list, counts, placesFor, pois: placed };
        return cover;
    };

    // Beste volgende stappen voor één regio: eerst bestaande posten gebruiken, anders een nieuwe bouwen.
    const advise = data => {
        if (data.advice) return data.advice;
        const { region } = data;
        const { posts, unitAt, owned } = coverModel();
        const homesOf = type => HOME[type] ?? [0, 17];
        const hosts = data.posts.filter(p => p.enabled).map(p => ({ ...p, isNew: false, ext: new Set(p.ext), pending: [...p.pending], todo: new Map(), room: roomOf(p) }));
        const sizeOf = home => posts.filter(p => p.home === home || p.home === SMALL[home]).length;
        const bigLeft = home => Math.floor(sizeOf(home) / 10) - posts.filter(p => p.planned.has(BIG[home])).length - hosts.filter(h => h.todo.has(BIG[home])).length;
        const steps = new Map();
        const extras = [];
        const step = (host, score) => {
            const key = host.isNew ? `new:${host.home}:${host.name}` : host.id;
            if (!steps.has(key)) steps.set(key, { host, score: 0, items: [] });
            steps.get(key).score += score;
            return steps.get(key);
        };
        const weight = { gebouw: 4, basis: 5, steun: 3, specialist: 2, landelijk: 1 };
        const typeLabel = t => load('vehicleTypes')[t]?.name ?? BASE.v[t]?.[0] ?? `type ${t}`;
        const newHost = (home, point) => {
            const town = townNear(point);
            const host = { isNew: true, home, name: town.name, lat: point.lat, lon: point.lon, ext: new Set(), planned: new Set(), built: [], pending: [], stock: new Map(), types: new Map(), todo: new Map(), level: 0 };
            host.room = { ...roomOf(host), start: START[home] ?? null };
            hosts.push(host);
            return host;
        };
        data.units.filter(u => u.level === 'short' || u.level === 'none').forEach(u => {
            const { unit, norm } = u;
            const importance = weight[unit.tier] * (0.2 + u.demand.share);
            // Voorkeur voor het type dat je zelf al het meest gebruikt.
            const types = [...unit.types].sort((a, b) => (owned.get(b) ?? 0) - (owned.get(a) ?? 0));
            const place = host => {
                if (unit.homes) return host.isNew && unit.homes.includes(host.home) ? { type: null, needs: [], cost: 0 } : null;
                // Het type dat hier met de minste aanpassingen kan staan; bij gelijke stand je eigen voorkeur.
                return types.filter(t => homesOf(t).includes(host.home)).map(type => placeIn(host, type, () => bigLeft(host.home) > 0))
                    .filter(Boolean).sort((a, b) => a.cost - b.cost)[0] ?? null;
            };
            const at = unitAt.get(unit.key).filter(x => x.n).map(x => x.post);
            // Zowel het gebied als je eigen POI's moeten binnen bereik komen.
            const area = AIRPORT.has(unit.key) ? u.area : [...u.area, ...u.spots.filter(p => !u.area.includes(p))];
            const size = area.length;
            let extra = u.missing;
            const placed = [...at];
            // Vul het gebied tot hooguit het deel 'rest' nog buiten 'km' ligt.
            const fill = (km, rest, smallest, rounds) => {
                let open = area.filter(p => !placed.some(x => kmBetween(p, x) <= km));
                const gain = p => open.reduce((sum, q) => sum + (kmBetween(p, q) <= km), 0);
                for (let round = 0; round < rounds && open.length && open.length / size > rest; round++) {
                    const best = { buy: null, extend: null, fresh: null };
                    hosts.forEach(host => {
                        const option = place(host);
                        if (!option) return;
                        const kind = option.cost ? 'extend' : 'buy';
                        const n = gain(host);
                        if (n > (best[kind]?.n ?? 0)) best[kind] = { n, host, option };
                    });
                    open.forEach(point => {
                        const n = gain(point);
                        if (n > (best.fresh?.n ?? 0)) best.fresh = { n, point };
                    });
                    const enough = x => x && x.n >= 0.6 * best.fresh.n;
                    let pick = enough(best.buy) ? best.buy : enough(best.extend) ? best.extend : null;
                    if ((pick ?? best.fresh).n / size < smallest) break;
                    if (!pick) {
                        const host = newHost(unit.homes?.[0] ?? homesOf(types[0])[0], best.fresh.point);
                        pick = { n: best.fresh.n, host, option: place(host) };
                    }
                    const { host, option } = pick;
                    const before = open.length;
                    open = open.filter(q => kmBetween(host, q) > km);
                    placed.push(host);
                    const gained = (before - open.length) / size;
                    const target = step(host, importance * gained);
                    if (option.type !== null) {
                        target.items.push({ unit: unit.name, label: typeLabel(option.type), n: 1, needs: option.needs, gained });
                        takePlace(host, option);
                        extra--;
                    } else target.items.push({ unit: unit.name, gained });
                }
            };
            fill(norm.km, 1 - COVER_TARGET, 0.02, 4);
            fill(MAX_KM, 0, 0, 6);
            if (extra > 0) {
                // Dekking is er of komt er met de stappen hierboven, maar het aantal is nog te laag.
                // Verdeel de rest over gebouwen met plek: eerst zonder aanpassing, dan waar er nog het minst staan.
                const count = p => unit.types.reduce((sum, t) => sum + (p.types.get(t) ?? 0), 0);
                const groups = new Map();
                let left = extra;
                for (; left > 0 && left > extra - 60; left--) {
                    const best = hosts.map(h => ({ h, option: place(h) })).filter(x => x.option && x.option.type !== null)
                        .sort((a, b) => a.option.cost - b.option.cost || a.h.isNew - b.h.isNew || count(a.h) - count(b.h) || a.h.name.localeCompare(b.h.name, 'nl'))[0];
                    if (!best) break;
                    const { h, option } = best;
                    const key = `${hosts.indexOf(h)}:${option.type}`;
                    if (!groups.has(key)) groups.set(key, { host: h, label: typeLabel(option.type), n: 0, needs: [] });
                    const group = groups.get(key);
                    group.n++;
                    group.needs.push(...option.needs);
                    h.types = new Map(h.types).set(option.type, (h.types.get(option.type) ?? 0) + 1);
                    takePlace(h, option);
                }
                extras.push({ unit: unit.name, label: [...groups.values()][0]?.label ?? typeLabel(types[0]), n: extra, have: u.have, need: u.need, waiting: u.waiting, groups: [...groups.values()], left, home: `${BASE.b[homesOf(types[0])[0]]}${extensionFor(types[0], homesOf(types[0])[0]) ? ` met uitbreiding ${extensionFor(types[0], homesOf(types[0])[0])}` : ''}`, score: importance });
            }
        });
        data.advice = { steps: [...steps.values()].sort((a, b) => b.score - a.score), extras: extras.sort((a, b) => b.score - a.score) };
        return data.advice;
    };

    // ---------- Weergave ----------

    const el = (tag, props = {}, ...children) => {
        const node = document.createElement(tag);
        Object.entries(props).forEach(([k, v]) => {
            if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
            else if (k in node) node[k] = v;
            else node.setAttribute(k, v);
        });
        node.append(...children.filter(c => c !== null && c !== undefined));
        return node;
    };
    const link = (href, text) =>
        el('a', { href, target: '_blank', rel: 'noopener' }, text);

    // Eigen schaduw-DOM, zodat de opmaak van het spel (en de donkere stijl) hier niet doorheen werkt.
    const host = el('div', { id: 'mko-host' });
    const root = host.attachShadow({ mode: 'open' });
    root.append(
        el('style', {
            textContent: `
:host{all:initial;--bg:#fff;--fg:#1d1d1d;--muted:#595959;--line:#d5d5d5;--head:#e4ebf2;--alt:#f3f6f9;--field:#fff;--border:#8a8a8a;--link:#0f4c81;--bad:#b3261e;--warn:#8a5200;--good:#1f6b25;--box:#fff5e0;--s0:#dcebf9;--s1:#aecdeb;--s2:#77a9d8;--s3:#3f7fbb;--s4:#164f86;--no:#d9822b;--yes:#cfe3cf;--dot:#0f3d6b}
:host(.dark){--bg:#1e2226;--fg:#f0f0f0;--muted:#b8bec4;--line:#434a51;--head:#303840;--alt:#272d33;--field:#2b3238;--border:#7d868e;--link:#8cc4ff;--bad:#ff9a91;--warn:#ffc266;--good:#8fdc95;--box:#3a3020;--s0:#24384b;--s1:#2f5578;--s2:#4079ab;--s3:#69a3d6;--s4:#a9d2f7;--no:#d9822b;--yes:#33513a;--dot:#d6eaff}
#mko-btn{position:fixed;left:12px;bottom:12px;z-index:9000;padding:8px 12px;border:1px solid #fff;border-radius:6px;background:#1f4e79;color:#fff;font:600 13px sans-serif;cursor:pointer;box-shadow:0 1px 5px #0006}
#mko{position:fixed;inset:3vh 2vw;z-index:9001;display:flex;flex-direction:column;background:var(--bg);color:var(--fg);border:1px solid var(--border);border-radius:8px;box-shadow:0 4px 30px #0009;font:14px/1.45 sans-serif}
#mko[hidden]{display:none}
header,.mko-bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line)}
h2{margin:0;font-size:17px;flex:1}
button,input,select{font:inherit;color:var(--fg);background:var(--field);border:1px solid var(--border);border-radius:4px;padding:4px 8px}
input[type=number]{width:64px}
.mko-body{overflow:auto;flex:1;padding:0 14px 14px}
table{border-collapse:collapse;width:100%}
th{position:sticky;top:0;background:var(--head);text-align:left;padding:6px 8px}
th button{all:unset;cursor:pointer;font-weight:600}
th button:focus-visible{outline:2px solid var(--link)}
td{padding:6px 8px;border-top:1px solid var(--line);vertical-align:top}
a{color:var(--link)}
.mko-l2>td:first-child{border-left:5px solid var(--bad)}
.mko-l1>td:first-child{border-left:5px solid var(--warn)}
.mko-l0>td:first-child{border-left:5px solid var(--good)}
.mko-bad{color:var(--bad);font-weight:600}
.mko-warn{color:var(--warn);font-weight:600}
.mko-good{color:var(--good);font-weight:600}
.mko-muted{color:var(--muted)}
.mko-box{margin:12px 0;padding:10px;border:1px solid var(--warn);border-radius:6px;background:var(--box)}
ul{margin:4px 0;padding-left:22px}
p{margin:8px 0}
#mko-btn.mko-alert{background:#8a3b00}
.mko-done{border-color:var(--good);border-width:2px}
:host(.standalone) #mko{inset:0;border:0;border-radius:0;box-shadow:none}
.mko-scroll{max-height:35vh;overflow:auto;margin-top:6px}
.mko-scroll details{margin:4px 0 4px 14px}
summary{cursor:pointer}
.mko-detail td{background:var(--alt)}
[hidden]{display:none!important}
.mko-tabs{display:flex;flex-wrap:wrap;gap:4px;padding:8px 14px 0;border-bottom:1px solid var(--line)}
.mko-tabs button{border-bottom:0;border-radius:4px 4px 0 0;padding:6px 14px;cursor:pointer}
.mko-tabs button[aria-selected=true]{background:var(--head);font-weight:600;box-shadow:inset 0 3px var(--link)}
.mko-chips button[aria-pressed=true]{background:var(--head);font-weight:600;border-color:var(--link)}
td.mko-nowrap{white-space:nowrap}
h3{font-size:15px;margin:14px 0 6px}
.mko-cover{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;margin-top:12px}
.mko-figure{margin:0;flex:1 1 360px;max-width:560px}
.mko-side{flex:2 1 460px;min-width:0}
.mko-map{display:block;width:100%;max-height:62vh}
.mko-region{stroke:var(--bg);stroke-width:.6;cursor:pointer}
.mko-region:hover,.mko-region.chosen{stroke:var(--fg)}
.mko-outline{fill:none;stroke:var(--border);stroke-width:.35;pointer-events:none}
path.plain{fill:var(--alt);stroke:var(--border);stroke-width:.35}
path.s0{fill:var(--s0)}path.s1{fill:var(--s1)}path.s2{fill:var(--s2)}path.s3{fill:var(--s3)}path.s4{fill:var(--s4)}
path.mko-yes{fill:var(--yes);pointer-events:none}path.mko-no{fill:var(--no);pointer-events:none}
path.mko-poi{fill:var(--bg);stroke:var(--fg);stroke-width:.3}path.mko-poi.late{fill:var(--bad);stroke:var(--bg)}
i.mko-poi{background:var(--bg);border-color:var(--fg);border-radius:0;width:9px;height:9px;transform:rotate(45deg)}i.mko-poi.late{background:var(--bad)}
circle.mko-dot{fill:var(--dot);stroke:var(--bg);stroke-width:.25}
figcaption{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:8px;color:var(--muted)}
.mko-key{display:inline-flex;align-items:center;gap:5px}
.mko-key i{width:12px;height:12px;border-radius:3px;border:1px solid var(--border)}
i.plain{background:var(--alt)}i.s0{background:var(--s0)}i.s1{background:var(--s1)}i.s2{background:var(--s2)}i.s3{background:var(--s3)}i.s4{background:var(--s4)}
i.mko-yes{background:var(--yes)}i.mko-no{background:var(--no)}i.mko-dot{background:var(--dot);border-radius:50%}
button.mko-link{all:unset;color:var(--link);cursor:pointer;text-decoration:underline}
button.mko-link:focus-visible{outline:2px solid var(--link)}
.mko-fold{margin:6px 0}`,
        })
    );

    const TABS = [['posts', 'Posten en personeel'], ['trainings', 'Opleidingen'], ['presets', 'Inzetvoorstellen'], ['cover', 'Dekking']];
    const savedTab = load('view').tab;
    const state = { tab: TABS.some(([id]) => id === savedTab) ? savedTab : 'posts', list: 'add', season: '', presetText: '', showIgnored: false, region: '', unit: '', coverView: 'map', showFree: false, allSteps: false, text: '', dispatch: '', type: '', shortOnly: false, waitOnly: false, hiringOnly: false, idleOnly: false, staleOnly: false, sort: 'level', dir: -1, open: new Set() };
    const button = el('button', { id: 'mko-btn', type: 'button', onclick: () => toggle(true) }, 'Overzicht');
    const status = el('span', { className: 'mko-muted' });
    const search = el('input', { type: 'search', placeholder: 'Zoek post of voertuig', oninput: e => { state.text = e.target.value.toLowerCase(); render(); } });
    const dispatchSelect = el('select', { onchange: e => { state.dispatch = e.target.value; render(); } });
    const typeSelect = el('select', { onchange: e => { state.type = e.target.value; render(); } });
    const shortBox = el('input', { type: 'checkbox', onchange: e => { state.shortOnly = e.target.checked; render(); } });
    const idleBox = el('input', { type: 'checkbox', onchange: e => { state.idleOnly = e.target.checked; render(); } });
    const hiringBox = el('input', { type: 'checkbox', onchange: e => { state.hiringOnly = e.target.checked; render(); } });
    const staleBox = el('input', { type: 'checkbox', onchange: e => { state.staleOnly = e.target.checked; render(); } });
    const daysInput = el('input', { type: 'number', min: 1, max: 90, value: staleDays(), onchange: e => {
        const days = Math.min(90, Math.max(1, Math.round(+e.target.value) || 3));
        e.target.value = days;
        save('settings', { ...load('settings'), staleDays: days });
        render();
    } });
    const waitBox = el('input', { type: 'checkbox', onchange: e => { state.waitOnly = e.target.checked; render(); } });
    const body = el('div', { className: 'mko-body' });
    // Een vaste naam: nog een keer klikken haalt hetzelfde venster naar voren.
    function openWindow() {
        const opened = window.open(WINDOW_URL, 'meldkamer-overzicht', 'popup=yes,width=1300,height=850');
        if (!opened) {
            error = 'Je browser hield het venster tegen. Sta pop-ups toe voor meldkamerspel.com.';
            render();
            return;
        }
        opened.focus();
        toggle(false);
    }
    // Eén klik haalt één personeelslijst op. Bewust geen lus: scripts mogen geen massa's verzoeken doen.
    let queue = [];
    let reading = false;
    // Tijdstip van de laatste poging, zodat een post die mislukt niet meteen terugkomt.
    const readNow = new Map();
    const justRead = id => Date.now() - (readNow.get(id) ?? 0) < 60 * 60 * 1000;
    const nextButton = el('button', {
        type: 'button',
        onkeydown: e => { if (e.repeat) e.preventDefault(); },
        onclick: async () => {
            const post = queue[0];
            if (!post || reading) return;
            reading = true;
            nextButton.disabled = true;
            nextStatus.className = 'mko-muted';
            nextStatus.textContent = `${post.name} inlezen...`;
            try {
                const res = await fetch(`/buildings/${post.id}/personals`);
                if (!res.ok) throw new Error(`fout ${res.status}`);
                const page = new DOMParser().parseFromString(await res.text(), 'text/html');
                if (!learnTrainings(post.id, page)) throw new Error('geen personeelslijst gevonden');
                matchKnown();
                nextStatus.textContent = `${post.name} ingelezen`;
            } catch (e) {
                nextStatus.className = 'mko-bad';
                nextStatus.textContent = `${post.name} overgeslagen: ${e.message}`;
            }
            readNow.set(post.id, Date.now());
            reading = false;
            render();
        },
    });
    const nextStatus = el('span', { className: 'mko-muted', role: 'status' });
    const tabButtons = TABS.map(([id]) => el('button', { type: 'button', role: 'tab', onclick: () => {
        state.tab = id;
        save('view', { tab: id });
        body.scrollTop = 0;
        if (id === 'presets') loadPresets();
        if (id === 'cover') loadCover();
        render();
    } }));
    const postsBar = el('div', { className: 'mko-bar' }, search, dispatchSelect, typeSelect,
        el('label', {}, shortBox, ' Alleen posten met aandachtspunt'),
        el('label', {}, waitBox, ' Alleen voertuigen buiten dienst met opleidingseis'),
        el('label', {}, idleBox, ' Alleen opgeleid personeel zonder voertuig'),
        el('label', {}, hiringBox, ' Alleen te weinig personeel zonder werving'),
                    el('label', {}, staleBox, ' Alleen gewijzigde posten met oude gegevens'),
            el('label', {}, 'Waarschuw na ', daysInput, ' dagen'),
            nextButton, nextStatus);
    const presetSearch = el('input', { type: 'search', placeholder: 'Zoek nummer, melding of voertuig', oninput: e => { state.presetText = e.target.value.toLowerCase(); render(); } });
    const ignoredBox = el('input', { type: 'checkbox', onchange: e => { state.showIgnored = e.target.checked; render(); } });
    const seasonSelect = el('select', { 'aria-label': 'Seizoensmeldingen', onchange: e => { state.season = e.target.value; body.scrollTop = 0; render(); } },
        el('option', { value: '' }, 'Alle meldingen'), el('option', { value: 'only' }, 'Alleen seizoen'), el('option', { value: 'without' }, 'Zonder seizoen'));
    const listButtons = LISTS.map(([id]) => el('button', { type: 'button', onclick: () => { state.list = id; body.scrollTop = 0; render(); } }));
    const presetBar = el('div', { className: 'mko-bar mko-chips' }, ...listButtons, seasonSelect, presetSearch, el('label', {}, ignoredBox, ' Toon genegeerde'));
    const regionSelect = el('select', { 'aria-label': 'Veiligheidsregio', onchange: e => { state.region = e.target.value; state.allSteps = false; render(); } });
    const unitSelect = el('select', { 'aria-label': 'Eenheid', onchange: e => { state.unit = e.target.value; render(); } });
    const freeBox = el('input', { type: 'checkbox', onchange: e => { state.showFree = e.target.checked; render(); } });
    const freeLabel = el('label', {}, freeBox, ' Toon ook wat nu niet nodig is');
    const coverButtons = [['map', 'Dekking'], ['missing', 'Nog niet in bezit'], ['pois', 'POI\'s'], ['layout', 'Meldkamers en regio\'s'], ['norms', 'Normen']]
        .map(([id, label]) => [id, el('button', { type: 'button', onclick: () => { state.coverView = id; body.scrollTop = 0; render(); } }, label)]);
    const coverBar = el('div', { className: 'mko-bar mko-chips' }, ...coverButtons.map(([, b]) => b), regionSelect, unitSelect, freeLabel);
    const panel = el('div', { id: 'mko', hidden: true, role: 'dialog', 'aria-label': 'Meldkamer Overzicht' },
        el('header', {},
            el('h2', {}, 'Meldkamer Overzicht'),
            status,
            el('button', { type: 'button', onclick: () => { refresh(); if (state.tab === 'presets') loadPresets(true); if (state.tab === 'cover') { missionsTriedAt = poisTriedAt = 0; loadCover(); } } }, 'Vernieuwen'),
            standalone ? null : el('button', { type: 'button', onclick: openWindow }, 'Eigen venster'),
            el('button', { type: 'button', onclick: () => (standalone ? window.close() : toggle(false)) }, 'Sluiten')),
        el('div', { className: 'mko-tabs', role: 'tablist' }, ...tabButtons),
        postsBar, presetBar, coverBar, body);
    if (standalone) {
        document.head.append(el('style', { textContent: 'body>*:not(#mko-host){display:none!important}' }));
        panel.hidden = false;
        root.append(panel);
    } else root.append(button, panel);
    document.body.append(host);
    // Typen in het zoekveld mag geen sneltoetsen van het spel of LSS-Manager starten.
    ['keydown', 'keyup', 'keypress'].forEach(type =>
        root.addEventListener(type, e => {
            if (e.key !== 'Escape') e.stopPropagation();
        })
    );

    let freshTimer;
    const toggle = show => {
        panel.hidden = !show;
        if (show && Date.now() - fetchedAt > MAX_AGE) refresh();
        else render();
        if (show && state.tab === 'presets') loadPresets();
        if (show && state.tab === 'cover') loadCover();
        if (show && (state.tab === 'posts' || state.tab === 'presets')) (state.tab === 'posts' ? search : presetSearch).focus();
    };
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !panel.hidden && !standalone) toggle(false);
    });
    // Bijwerken zodra je in een ander tabblad een personeelslijst of voertuig opent.
    window.addEventListener('storage', e => {
        if (!e.key?.startsWith(KEY)) return;
        if (e.key === `${KEY}people`) matchKnown();
        if (e.key === `${KEY}presetsIgnored`) compared = null;
        if (e.key === `${KEY}coverage`) cover = null;
        if (e.key === `${KEY}presetsChanged` && presets) {
            // Niet in beeld? Dan ophalen zodra je het tabblad weer opent.
            presetsAt = 0;
            clearTimeout(presetTimer);
            presetTimer = setTimeout(() => {
                if (!panel.hidden && state.tab === 'presets') loadPresets(true);
            }, 2000);
        }
        render();
        // Net iemand op opleiding gezet: één keer ophalen om de eindtijd te weten.
        if (e.key === `${KEY}people` && Object.values(load('people')).some(x => x.fresh)) {
            clearTimeout(freshTimer);
            freshTimer = setTimeout(refresh, 3000);
        }
    });

    const fillSelect = (select, label, values, current) =>
        select.replaceChildren(
            el('option', { value: '' }, label),
            ...[...new Set(values)]
                .sort((a, b) => a.localeCompare(b, 'nl'))
                .map(v => el('option', { value: v, selected: v === current }, v))
        );

    // De koppeling opent alleen de wervingspagina van het spel. Werving starten doe je daar zelf.
    const hiringCell = p => el('div', {},
        el('div', { className: ['', 'mko-warn', 'mko-bad'][p.hiringShort] },
            p.hiringShort ? '⚠ ' : '', link(`/buildings/${p.id}/hire`, p.hiring.text)),
        p.targetLow ? el('div', { className: 'mko-warn' },
            p.target ? `⚠ Doel ${p.target} is lager dan nodig (${p.min})` : '⚠ Geen personeelsdoel ingesteld') : null);

    const trainingCell = p => {
        if (!Object.keys(p.needs).length && !p.hasLater && !p.learned)
            return p.incomplete
                ? el('span', { className: 'mko-muted' }, 'Opleidingseis onbekend')
                : el('span', { className: 'mko-muted' }, 'Geen opleiding nodig');
        const url = `/buildings/${p.id}/personals`;
        if (!p.learned)
            return el('div', {}, link(url, 'Open personeelslijst om in te lezen'),
                p.trainees.length ? el('div', {}, `Nu in opleiding: ${p.trainees.length}`) : null);
        const cell = el('div');
        const line = (className, text) => cell.append(el('div', { className }, text));
        p.trainingShort.forEach(t =>
            line(t.have < t.active ? 'mko-bad' : 'mko-warn',
                `${t.name}: tekort ${t.need - t.have} (${t.have} van ${t.need}${t.busy ? `, ${t.busy} in opleiding` : ''})`));
        if (p.ready) line('mko-good', `Genoeg opgeleid personeel om voertuigen buiten dienst vol te bezetten${p.toAssign ? `, nog ${p.toAssign} toe te wijzen` : ''}`);
        else if (!p.trainingShort.length && !p.doubleShort) line('', 'Opleidingen voldoende');
        if (p.doubleShort)
            line('mko-warn', `Samen ${p.doubleShort} te kort: mensen met meer opleidingen kunnen maar op één voertuig (${p.doubleCourses.join(', ')})`);
        const free = c => p.freeSeats[c];
        if (p.idle.length)
            line(p.idle.some(x => x.courses.some(free)) ? 'mko-warn' : 'mko-muted',
                `Opgeleid zonder voertuig: ${perCourse(p.idle).map(([c, n]) => `${c} ${n}${free(c) ? ` (${free(c)} ${free(c) === 1 ? 'plek' : 'plekken'} vrij)` : ''}`).join(', ')}`);
        if (p.misplaced.length)
            line('mko-warn', `Op een ander voertuig terwijl er plek is: ${perCourse(p.misplaced, free).map(([c, n]) => `${c} ${n}`).join(', ')}`);
        if ((p.idle.length || p.misplaced.length) && p.changes.length)
            line('mko-muted', 'Sinds het inlezen is er iets gewijzigd. Lees de post opnieuw in voor de juiste namen.');
        if (!p.learned.trained && Object.keys(p.learned.counts).length)
            line('mko-muted', 'Lees opnieuw in om te zien wie geen voertuig heeft.');
        if (p.trainees.length) line('', `Nu in opleiding: ${p.trainees.length}`);
        // Alleen als het script zelf niemand in opleiding herkent.
        const statuses = p.trainees.length ? [] : Object.entries(p.learned.statuses ?? {});
        // Veel verschillende waarden betekent dat het geen statuskolom is.
        if (statuses.length > 1 && statuses.length <= 6)
            line('', `Status personeel: ${statuses.map(([name, n]) => `${name} ${n}`).join(', ')}`);
        cell.append(el('div', { className: 'mko-muted' }, 'Gelezen op ',
            link(url, new Date(p.learned.at).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })),
            p.learned.staff !== p.staff ? ', aantal personeel is sindsdien gewijzigd' : ''));
        return cell;
    };

    const dateText = time => new Date(time).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' });
    const endText = x => (x.end ? `klaar ${dateText(x.end)}` : 'eindtijd nog onbekend');

    // Deelnemers bundelen per opleiding met eindtijd, en daarbinnen per post.
    const groupPeople = (people, posts) => {
        const groups = new Map();
        people.forEach(([key, x]) => {
            const id = `${x.schooling ?? x.course}|${x.end ?? ''}`;
            if (!groups.has(id)) groups.set(id, { course: x.course || 'Onbekende opleiding', end: x.end, x, posts: new Map() });
            const g = groups.get(id);
            if (!g.posts.has(x.post)) g.posts.set(x.post, { post: posts.find(p => p.id === x.post), id: x.post, keys: [], names: [], free: 0 });
            g.posts.get(x.post).keys.push(key);
            g.posts.get(x.post).names.push(x.bound ? `${x.name} (al bij ${x.bound})` : x.name);
            g.posts.get(x.post).free += !x.bound;
        });
        return [...groups.values()].sort((a, b) => (a.end ?? Infinity) - (b.end ?? Infinity));
    };
    const postLink = g => link(`/buildings/${g.id}/personals`, g.post?.name ?? `Post ${g.id}`);

    const askNotify = () =>
        'Notification' in window && Notification.permission === 'default'
            ? el('button', { type: 'button', onclick: () => Notification.requestPermission().then(render) }, 'Ook een melding op mijn bureaublad')
            : null;

    const doneBox = posts => {
        const done = Object.entries(load('people')).filter(([, x]) => x.end <= Date.now() && !x.hidden);
        if (!done.length) return null;
        return el('div', { className: 'mko-box mko-done' },
            el('b', {}, `Opleiding klaar: ${done.length} ${done.length === 1 ? 'persoon' : 'personen'}, waarvan ${done.filter(([, x]) => !x.bound).length} nog niet aan een voertuig gekoppeld`),
            ...groupPeople(done, posts).map(g => el('div', {},
                el('p', {}, el('b', {}, g.course), `, klaar sinds ${dateText(g.end)}`),
                el('ul', {}, ...[...g.posts.values()].map(q => {
                    const key = BASE.o[g.course] ?? g.course;
                    const fits = (q.post?.vehicles ?? []).filter(v => v.needs[key] && (v.max === null || v.assigned < v.max));
                    return el('li', {}, postLink(q), `: ${q.names.join(', ')}. `,
                        ...(!q.free ? [] : fits.length
                            ? ['Toewijzen aan: ', ...fits.flatMap((v, i) => [i ? ', ' : '', link(`/vehicles/${v.id}/zuweisung`, v.name), ` (${v.assigned} van ${v.max ?? '?'})`]), ' ']
                            : ['Geen voertuig gevonden dat deze opleiding vraagt en nog plek heeft. ']),
                        el('button', { type: 'button', onclick: () => {
                            const people = load('people');
                            q.keys.forEach(k => people[k] && (people[k].hidden = true));
                            save('people', people);
                            render();
                        } }, 'Afgehandeld'));
                })))));
    };

    // Inklapbaar blok dat bij het verversen open of dicht blijft zoals je het had staan.
    const unfolded = new Set(['all']);
    const foldable = (key, props, title, ...children) =>
        el('details', {
            ...props,
            open: unfolded.has(key),
            ontoggle: e => (e.currentTarget.open ? unfolded.add(key) : unfolded.delete(key)),
        }, el('summary', {}, title), ...children);

    let runningTotal = 0;
    const schoolingBox = posts => {
        runningTotal = 0;
        const now = Date.now();
        const busy = Object.entries(load('people')).filter(([, x]) => !(x.end <= now));
        const groups = groupPeople(busy, posts);
        // Lopende opleidingen waarvan het script (nog) geen deelnemers kent.
        const known = new Set(busy.map(([, x]) => x.schooling));
        const others = new Map();
        schoolings
            .filter(s => s.running && !known.has(s.id) && !(Date.parse(s.finish_time) <= now))
            .sort((a, b) => Date.parse(a.finish_time) - Date.parse(b.finish_time))
            .forEach(s => others.set(s.education_title, [...(others.get(s.education_title) ?? []), s]));
        const total = groups.length + [...others.values()].flat().length;
        runningTotal = total;
        if (!total) return null;
        const amount = (n, one, many) => `${n} ${n === 1 ? one : many}`;
        // Per opleiding één regel; de deelnemers verschijnen pas als je die regel openklapt.
        return foldable('all', { className: 'mko-box' }, `Lopende opleidingen: ${total}`,
            el('div', { className: 'mko-scroll' },
                ...groups.map(g => {
                    const posts = [...g.posts.values()];
                    const people = posts.reduce((n, q) => n + q.names.length, 0);
                    return foldable(`${g.course}|${g.end}`, {},
                        `${g.course}, ${endText(g)} (${amount(people, 'persoon', 'personen')}, ${amount(posts.length, 'post', 'posten')})`,
                        el('ul', {}, ...posts.map(q => el('li', {}, postLink(q), `: ${q.names.join(', ')}`))));
                }),
                others.size ? foldable('others', {},
                    `Deelnemers nog niet bekend: ${amount([...others.values()].flat().length, 'opleiding', 'opleidingen')}`,
                    el('ul', {}, ...[...others].map(([title, list]) => el('li', {},
                        `${title}${list.length > 1 ? ` (${list.length}x)` : ''}, eerste klaar ${isNaN(Date.parse(list[0].finish_time)) ? list[0].finish_time : dateText(list[0].finish_time)}`))),
                    el('p', { className: 'mko-muted' }, 'Lees de post van deze deelnemers één keer in. Wie je vanaf nu op een opleiding zet, onthoudt het script vanzelf.')) : null),
            askNotify());
    };

    // Bureaubladmelding, één keer per persoon. Dit kijkt alleen naar opgeslagen gegevens.
    const notifyDone = () => {
        const people = load('people');
        const fresh = Object.entries(people).filter(([, x]) => x.end <= Date.now() && !x.notified);
        if (!fresh.length) return;
        fresh.forEach(([, x]) => (x.notified = true));
        save('people', people);
        if ('Notification' in window && Notification.permission === 'granted')
            groupPeople(fresh, calculate().all).forEach(g =>
                new Notification(`Opleiding klaar: ${g.course}`, {
                    // Zelfde kenmerk in speltabblad en eigen venster, dus nooit dubbel in beeld.
                    tag: `mko-${g.course}-${g.end}`,
                    body: [...g.posts.values()].map(q => `${q.post?.name ?? `Post ${q.id}`}: ${q.names.join(', ')}`).join('\n'),
                }));
        render();
    };

    const detailRow = p => {
        const rows = p.vehicles.map(v =>
            el('tr', {},
                el('td', {}, link(`/vehicles/${v.id}`, v.name)),
                el('td', {}, v.type + (v.own ? ` (${v.own})` : '')),
                el('td', {}, String(v.status)),
                el('td', { className: v.short ? 'mko-warn' : '' }, `${v.assigned} van ${v.max ?? '?'}`)));
        const parts = [];
        if (rows.length)
            parts.push(el('table', {},
                el('tbody', {},
                    el('tr', {}, ...['Voertuig', 'Type', 'Status', 'Toegewezen personeel'].map(t => el('td', {}, el('b', {}, t)))),
                    ...rows)));
        if (p.learned) {
            const list = Object.entries(p.learned.counts).sort((a, b) => b[1] - a[1]);
            parts.push(el('p', {}, el('b', {}, 'Opgeleid personeel: '),
                list.map(([n, c]) => `${n} ${c}${(p.needs[n] ?? 0) + (p.laterNeeds[n] ?? 0) ? ` (nodig ${(p.needs[n] ?? 0) + (p.laterNeeds[n] ?? 0)})` : ''}`).join(', ') || 'niemand'));
        }
        const names = (title, list, text) => list.length && parts.push(el('p', {}, el('b', {}, title), list.map(text).join(', ')));
        names('Opgeleid zonder voertuig: ', p.idle, x => `${x.name} (${x.courses.join(', ')})`);
        names('Opgeleid, maar op een ander voertuig terwijl er plek is: ', p.misplaced, x => `${x.name} (${x.courses.join(', ')}, nu op ${x.bound})`);
        if (p.trainees.length)
            parts.push(el('p', {}, el('b', {}, 'In opleiding: '),
                p.trainees.map(x => `${x.name} (${x.course || 'onbekende opleiding'}, ${endText(x)})`).join(', ')));
        return el('tr', { className: 'mko-detail' }, el('td', { colSpan: 8 }, ...parts));
    };

    const COLUMNS = [
        ['name', 'Post'], ['type', 'Type'], ['staff', 'Personeel'], ['max', 'Nodig (min / max)'], ['hiringSort', 'Werving'],
        ['count', 'Voertuigen'], ['underAssigned', 'Niet vol toegewezen'], ['level', 'Opleidingen / aandacht'],
    ];
    const sortValue = (p, key) => (key === 'count' ? p.vehicles.length : p[key]);

    const staleNotice = count => {
        if (!count) return null;
        const days = staleDays();
        return el('div', { className: 'mko-box', role: 'status' },
            el('b', {}, `⚠ ${count} ${count === 1 ? 'post is' : 'posten zijn'} gewijzigd en al ${days} ${days === 1 ? 'dag' : 'dagen'} of langer niet ingelezen. `),
            'De opleidingsgegevens kunnen daar verouderd zijn. "Lees volgende post in" begint met deze posten. ',
            el('button', { type: 'button', onclick: () => {
                state.staleOnly = !state.staleOnly;
                staleBox.checked = state.staleOnly;
                render();
            } }, state.staleOnly ? 'Toon weer alle posten' : 'Toon alleen deze posten'));
    };

    const unknownBox = unknown => {
        if (!unknown.length) return null;
        return el('div', { className: 'mko-box' },
            el('b', {}, 'Nieuwe voertuigtypen die de startlijst niet kent'),
            el('p', {}, 'Open het voorbeeld, dan leest het script de naam. Vul de bemanning zelf in; daarna rekent het overzicht ermee.'),
            ...unknown.map(u => {
                const min = el('input', { type: 'number', min: 0, value: u.own.min ?? '', 'aria-label': 'Minimale bemanning' });
                const max = el('input', { type: 'number', min: 0, value: u.own.max ?? '', 'aria-label': 'Maximale bemanning' });
                return el('div', { style: 'margin-top:6px' },
                    link(`/vehicles/${u.example}`, u.own.name ?? `Type ${u.id}`), ` (${u.amount}x) min `, min, ' max ', max, ' ',
                    el('button', { type: 'button', onclick: () => {
                        if (min.value === '' || max.value === '' || +min.value < 0 || +max.value < +min.value) {
                            max.setCustomValidity('Vul een minimum in en een maximum dat minstens even hoog is.');
                            max.reportValidity();
                            max.setCustomValidity('');
                            return;
                        }
                        const types = load('vehicleTypes');
                        types[u.id] = { ...types[u.id], min: +min.value, max: +max.value };
                        save('vehicleTypes', types);
                        render();
                    } }, 'Bewaren'));
            }));
    };

    const LIST_TEXT = {
        add: 'Meldingen zonder eigen voorstel die minstens drie soorten voertuigen vragen. Klik op Invullen: het formulier opent met naam en voertuigen al ingevuld. Controleer het en sla het zelf op, dan verdwijnt de melding hier. Laat het nummer vooraan de naam staan.',
        fix: 'Voorstellen met minder voertuigen dan het spel vast vraagt. Klik op Aanvullen: het voorstel opent met de tekorten al opgehoogd. Na het opslaan verdwijnt het hier. Vul je bewust aan met losse knoppen, klik dan op Negeren.',
        small: 'Meldingen zonder eigen voorstel met hooguit twee soorten voertuigen. Die kun je ook met je losse knoppen alarmeren.',
        move: 'Voorstellen voor seizoensmeldingen die nu in een andere categorie staan. Klik op Verplaatsen: het voorstel opent met de categorie Seizoen al gekozen. Na het opslaan verdwijnt het hier.',
        gone: 'Voorstellen met een nummer dat nu niet in de meldingenlijst staat. Seizoensmeldingen kunnen later terugkomen, dus verwijder ze niet te snel.',
    };
    const fillButton = r => el('button', { type: 'button', title: 'Opent het formulier met alles ingevuld. Opslaan doe je zelf.', onclick: () => openFilled(r) },
        r.move ? 'Verplaatsen' : r.preset ? 'Aanvullen' : 'Invullen');

    const presetView = () => {
        const inSeason = r => !state.season || seasonal(r.mission) === (state.season === 'only');
        const counts = presets && missions
            ? Object.fromEntries(Object.entries(comparePresets()).map(([id, rows]) => [id, rows.filter(inSeason)])) : null;
        LISTS.forEach(([id, label], i) => {
            listButtons[i].textContent = counts ? `${label} (${counts[id].filter(r => !r.ignored).length})` : label;
            listButtons[i].setAttribute('aria-pressed', String(id === state.list));
        });
        const problem = presetError ? el('p', { className: 'mko-bad' }, presetError) : null;
        if (!counts) return [problem ?? el('p', {}, 'Inzetvoorstellen en meldingenlijst ophalen...')];

        const list = state.list;
        const all = counts[list];
        const rows = all.filter(r =>
            (state.showIgnored || !r.ignored) &&
            (!state.presetText || [r.id, r.mission?.name, r.preset?.caption, r.needs].some(t => t?.toLowerCase().includes(state.presetText))));
        const ignoreButton = r => el('button', { type: 'button', onclick: () => {
            const ignored = load('presetsIgnored');
            if (r.ignored) delete ignored[r.key];
            else ignored[r.key] = true;
            save('presetsIgnored', ignored);
            compared = null;
            render();
        } }, r.ignored ? 'Terugzetten' : 'Negeren');
        const extra = m => {
            const { water_needed: water, foam_needed: foam } = m?.requirements ?? {};
            const patients = m?.additional?.possible_patient;
            const parts = [water && `${water.toLocaleString('nl-NL')} liter water`, foam && `${foam.toLocaleString('nl-NL')} liter schuim`, patients && `maximaal ${patients} ${patients === 1 ? 'patiënt' : 'patiënten'}`].filter(Boolean);
            return parts.length ? el('div', { className: 'mko-muted' }, `Ook: ${parts.join(', ')}`) : null;
        };
        const heads = { add: ['Nummer', 'Melding', 'Nodig', ''], small: ['Nummer', 'Melding', 'Nodig', ''], fix: ['Nummer', 'Jouw voorstel', 'Komt tekort', 'Volledige eis', ''], move: ['Nummer', 'Jouw voorstel', 'Nu in categorie', ''], gone: ['Nummer', 'Jouw voorstel', ''] }[list];
        const cells = r => {
            const when = r.when ? el('div', { className: r.order ? 'mko-muted' : 'mko-warn' }, r.when) : null;
            if (list === 'gone') return [el('td', {}, link(`/aaos/${r.preset.id}/edit`, r.preset.caption)), el('td', {}, ignoreButton(r))];
            if (list === 'move') return [
                el('td', {}, link(`/aaos/${r.preset.id}/edit`, r.preset.caption), el('div', { className: 'mko-muted' }, r.mission.name), when),
                el('td', {}, r.from),
                el('td', { className: 'mko-nowrap' }, fillButton(r), ' ', ignoreButton(r))];
            if (list === 'fix') return [
                el('td', {}, link(`/aaos/${r.preset.id}/edit`, r.preset.caption), el('div', { className: 'mko-muted' }, r.mission.name), when),
                el('td', { className: 'mko-bad' }, r.short),
                el('td', {}, r.needs, extra(r.mission)),
                el('td', { className: 'mko-nowrap' }, fillButton(r), ' ', ignoreButton(r))];
            return [
                el('td', {}, link(`/einsaetze/${r.id.split('-')[0]}${r.id.includes('-') ? `?overlay_index=${r.id.split('-')[1]}` : ''}`, r.mission.name), when),
                el('td', {}, r.needs, extra(r.mission)),
                el('td', { className: 'mko-nowrap' }, fillButton(r), ' ', ignoreButton(r))];
        };
        const total = all.filter(r => !r.ignored).length;
        return [
            problem,
            el('p', { className: 'mko-muted' }, `${LIST_TEXT[list]} `,
                list === 'add' || list === 'small' ? link('/aaos/new', 'Nieuw inzetvoorstel maken') : null),
            el('p', { className: 'mko-muted' }, `${rows.length} getoond, ${total} open${all.length - total ? `, ${all.length - total} genegeerd` : ''}. ${presetsBusy ? 'Bezig met bijwerken...' : `Voorstellen opgehaald om ${new Date(presetsAt).toLocaleTimeString('nl-NL')}.`}`),
            rows.length
                ? el('table', {},
                    el('thead', {}, el('tr', {}, ...heads.map(h => el('th', {}, h)))),
                    el('tbody', {}, ...rows.map(r => el('tr', {}, el('td', {}, r.id), ...cells(r)))))
                : el('p', { className: 'mko-good' }, total ? 'Niets gevonden met deze zoekterm.' : state.season ? 'Niets te doen met dit filter.' : 'Niets meer te doen in deze lijst.'),
        ].filter(Boolean);
    };

    // ---------- Dekking: weergave ----------

    const LEVEL_TEXT = { ok: ['✓ Op orde', 'mko-good'], short: ['! Tekort', 'mko-warn'], none: ['✕ Ontbreekt', 'mko-bad'], free: ['Nu niet nodig', 'mko-muted'] };
    const percent = n => `${Math.round(n * 100)}%`;
    const svg = (tag, attrs = {}, ...children) => {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        Object.entries(attrs).forEach(([k, v]) => (k.startsWith('on') ? node.addEventListener(k.slice(2), v) : node.setAttribute(k, v)));
        node.append(...children.filter(Boolean));
        return node;
    };
    const saveCoverage = change => {
        const own = load('coverage');
        change(own);
        save('coverage', own);
        cover = null;
        render();
    };

    const coverMap = (model, chosen, unit) => {
        const S = 100;
        const x = p => (p.lon * KM_LON * S) / 100, y = p => (-p.lat * KM_LAT * S) / 100;
        const area = chosen ? [chosen.region] : REGIONS;
        const pad = chosen ? 4 : 6;
        const xs = area.flatMap(r => r.lon.map(lon => x({ lon }))), ys = area.flatMap(r => r.lat.map(lat => y({ lat })));
        const [left, right, top, bottom] = [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...ys) - pad, Math.max(...ys) + pad];
        const width = right - left, height = bottom - top;
        const dot = Math.max(width, height) / 110;
        const shape = r => r.rings.map(ring => `M${ring.map(p => `${x(p).toFixed(2)},${y(p).toFixed(2)}`).join('L')}Z`).join('');
        const map = svg('svg', { viewBox: `${left} ${top} ${width} ${height}`, class: 'mko-map', role: 'img', 'aria-label': unit ? `Kaart met de dekking van ${unit.name}` : 'Kaart met per veiligheidsregio het deel dat op orde is' });
        model.regions.forEach(data => {
            const share = data.judged ? data.ok / data.judged : 0;
            const text = unit
                ? `${data.region.name}: ${pointsFor(data.region, unit).length ? `${unit.name} dekt ${percent(data.units.find(u => u.unit === unit).pct)}` : `geen ${lacksText(unit)}`}`
                : `${data.region.name}: ${data.ok} van ${data.judged} op orde, ${data.posts.length} gebouwen`;
            const fill = unit ? 'plain' : !data.posts.length ? 'plain' : `s${Math.min(4, Math.floor(share * 5))}`;
            map.append(svg('path', { d: shape(data.region), class: `mko-region ${fill}${chosen === data ? ' chosen' : ''}`, onclick: () => { state.region = data.region.name; body.scrollTop = 0; render(); } }, svg('title', {}, text)));
        });
        if (unit) {
            const { km } = normOf(unit);
            const at = model.unitAt.get(unit.key).filter(e => e.n);
            const half = (GRID_KM * S) / 200;
            const cells = { yes: '', no: '' };
            area.forEach(r => pointsFor(r, unit).forEach(p => {
                cells[at.some(e => kmBetween(p, e.post) <= km) ? 'yes' : 'no'] += `M${(x(p) - half).toFixed(2)},${(y(p) - half).toFixed(2)}h${half * 2}v${half * 2}h${-half * 2}Z`;
            }));
            map.append(svg('path', { d: cells.yes, class: 'mko-yes' }), svg('path', { d: cells.no, class: 'mko-no' }));
            model.regions.forEach(({ region }) => map.append(svg('path', { d: shape(region), class: 'mko-outline' })));
        }
        const spots = [];
        if (unit) {
            const { km } = normOf(unit);
            const at = model.unitAt.get(unit.key).filter(e => e.n);
            const size = dot * 0.9;
            model.pois.filter(p => model.placesFor.get(unit.key).has(p.caption)).filter(p => x(p) > left && x(p) < right && y(p) > top && y(p) < bottom).forEach(p => {
                const late = !at.some(e => kmBetween(p, e.post) <= km);
                spots.push({ late });
                map.append(svg('path', { d: `M${x(p)},${y(p) - size}l${size},${size}l${-size},${size}l${-size},${-size}Z`, class: `mko-poi${late ? ' late' : ''}` }, svg('title', {}, `POI ${p.caption}${late ? `: verder dan ${km} km` : ''}`)));
            });
        }
        const dots = unit ? model.unitAt.get(unit.key).filter(e => e.n).map(e => ({ ...e.post, label: unit.homes ? e.post.name : `${e.post.name}: ${e.n}x ${unit.name}` }))
            : chosen ? chosen.posts.map(p => ({ ...p, label: `${p.name} (${p.dispatchName})` })) : [];
        dots.filter(p => { const px = x(p), py = y(p); return px > left && px < right && py > top && py < bottom; })
            .forEach(p => map.append(svg('circle', { cx: x(p), cy: y(p), r: dot, class: 'mko-dot' }, svg('title', {}, p.label))));
        const key = (cls, text) => el('span', { className: 'mko-key' }, el('i', { className: cls }), text);
        const legend = unit
            ? [key('mko-yes', `Binnen ${normOf(unit).km} km`), key('mko-no', 'Buiten bereik'), lacksText(unit) ? key('plain', `Telt niet mee: geen ${lacksText(unit)}`) : null,
               spots.length ? key('mko-poi', 'Eigen POI binnen bereik') : null, spots.some(p => p.late) ? key('mko-poi late', 'Eigen POI buiten bereik') : null, key('mko-dot', unit.homes ? 'Gebouw' : 'Post met deze eenheid')]
            : [key('plain', 'Geen gebouwen'), key('s0', '0-20% op orde'), key('s1', '20-40%'), key('s2', '40-60%'), key('s3', '60-80%'), key('s4', '80-100%'), chosen ? key('mko-dot', 'Gebouw') : null];
        return el('figure', { className: 'mko-figure' }, map, el('figcaption', {}, ...legend.filter(Boolean)));
    };

    const table = (heads, rows) => el('table', {},
        el('thead', {}, el('tr', {}, ...heads.map(h => el('th', {}, h)))), el('tbody', {}, ...rows));
    const areaText = u => {
        const land = landOf(u.unit);
        if (!u.area.length) return `Geen ${lacksText(u.unit)} in deze regio`;
        if (AIRPORT.has(u.unit.key)) return `${Math.round(u.pct * u.area.length)} van ${u.area.length} vliegvelden en vliegveld-POI's`;
        return `${percent(u.pct)}${land ? ` van ${land[2]}` : ''}${u.far ? `, ${u.far < 0.01 ? 'minder dan 1%' : percent(u.far)} verder dan ${MAX_KM} km` : ''}${u.spots.length ? `, ${u.reached} van ${u.spots.length} POI's` : ''}`;
    };
    const levelCell = level => el('td', { className: `mko-nowrap ${LEVEL_TEXT[level][1]}` }, LEVEL_TEXT[level][0]);

    // Wat er eerst aan een gebouw moet gebeuren, zonder dubbele regels.
    const firstText = needs => {
        const level = Math.max(0, ...needs.filter(x => x.kind === 'level').map(x => x.level));
        const counts = new Map();
        needs.filter(x => x.name).forEach(x => {
            const q = counts.get(x.name) ?? { kind: x.kind, n: 0 };
            counts.set(x.name, { kind: q.kind, n: q.n + (x.done ? 0 : 1) });
        });
        return [level ? `bouw uit naar niveau ${level}` : '', ...[...counts].map(([name, { kind, n }]) =>
            kind === 'on' ? `zet uitbreiding ${name} aan` : kind === 'wait' ? `wacht tot uitbreiding ${name} klaar is` : `bouw ${n > 1 ? `${n}x ` : ''}uitbreiding ${name}`)].filter(Boolean).join(', ');
    };
    const hostName = host => (host.isNew ? el('b', {}, `Nieuw: ${BASE.b[host.home]} in de omgeving van ${host.name}`) : link(`/buildings/${host.id}`, host.name));
    const stepRow = s => {
        const gains = i => (i.gained ? `, dekt ${percent(i.gained)} extra` : '');
        const what = i => (!i.label ? `geeft dekking als ${i.unit.toLowerCase()}${gains(i)}` : `${i.n}x ${i.label} voor ${i.unit}${gains(i)}`);
        const first = firstText(s.items.flatMap(i => i.needs ?? []));
        return el('li', {}, hostName(s.host),
            el('ul', {}, first ? el('li', {}, el('b', {}, 'Eerst: '), first) : '', ...s.items.map(i => el('li', {}, what(i)))));
    };
    const extraRow = x => {
        const line = g => {
            const first = firstText(g.needs);
            return el('li', {}, hostName(g.host), `: ${g.n}x ${g.label}${first ? `. Eerst: ${first}` : ', daar is plek'}`);
        };
        const shown = x.groups.slice(0, 4);
        const rest = x.groups.slice(4).reduce((sum, g) => sum + g.n, 0);
        return el('li', {}, `${x.unit}: nog ${x.n}x ${x.label} (nu ${x.have} van ${x.need}${x.waiting ? `, ${x.waiting} buiten dienst` : ''})`,
            el('ul', {}, ...shown.map(line),
                rest ? el('li', {}, `De overige ${rest} passen bij ${x.groups.length - 4} andere gebouwen in deze regio.`) : '',
                x.left ? el('li', {}, `Voor ${x.left} is hier bij je gebouwen geen plek meer, ook niet na uitbouwen: bouw daarvoor een extra ${x.home}.`) : ''));
    };

    const coverOverview = model => {
        const unit = ALL_UNITS.find(u => u.key === state.unit) ?? null;
        const chosen = model.regions.find(r => r.region.name === state.region) ?? null;
        const parts = [];
        const right = el('div', { className: 'mko-side' });
        if (!chosen) {
            const rows = [...model.regions].sort((a, b) => b.posts.length - a.posts.length || a.region.name.localeCompare(b.region.name, 'nl')).map(data => {
                const u = unit && data.units.find(q => q.unit === unit);
                const basis = key => percent(data.units.find(q => q.unit.key === key).pct);
                return el('tr', {},
                    el('td', {}, el('button', { type: 'button', className: 'mko-link', onclick: () => { state.region = data.region.name; body.scrollTop = 0; render(); } }, data.region.name)),
                    el('td', {}, String(data.posts.length)),
                    ...(u ? [el('td', {}, areaText(u)), el('td', {}, u.unit.homes || !u.area.length ? '' : `${u.have} van ${u.need}`), levelCell(u.level)]
                        : [el('td', {}, basis('firetrucks')), el('td', {}, basis('ambulances')), el('td', {}, basis('police_cars')),
                           el('td', {}, data.posts.length ? `${data.ok} van ${data.judged}` : 'Nog niet begonnen')]));
            });
            right.append(table(unit ? ['Regio', 'Gebouwen', 'Gebied gedekt', 'Aantal', 'Oordeel'] : ['Regio', 'Gebouwen', 'Tankautospuit', 'Ambulance', 'Politie', 'Eenheden op orde'], rows));
        } else {
            const { steps: advice, extras: allExtras } = advise(chosen);
            const extras = allExtras.filter(x => !unit || x.unit === unit.name);
            const rows = unit ? advice.filter(s => s.items.some(i => i.unit === unit.name)).map(s => ({ ...s, items: s.items.filter(i => i.unit === unit.name) })) : advice;
            const shown = state.allSteps ? rows : rows.slice(0, 8);
            right.append(
                el('h3', {}, `${chosen.region.name}: beste volgende stappen`),
                rows.length ? el('ol', {}, ...shown.map(stepRow)) : el('p', { className: 'mko-good' }, 'Voor het bereik is hier volgens je normen niets extra nodig.'),
                rows.length > shown.length ? el('button', { type: 'button', onclick: () => { state.allSteps = true; render(); } }, `Toon alle ${rows.length} stappen`) : '',
                extras.length ? foldable('extras', { className: 'mko-box' }, `Te weinig voertuigen in aantal: ${extras.length} eenheden`,
                    el('ul', {}, ...extras.map(extraRow))) : '');
        }
        parts.push(el('div', { className: 'mko-cover' }, coverMap(model, chosen, unit), right));
        if (chosen) {
            const order = { none: 0, short: 1, ok: 2, free: 3 };
            const units = chosen.units.filter(u => !unit || u.unit === unit).filter(u => state.showFree || u.level !== 'free')
                .sort((a, b) => order[a.level] - order[b.level] || b.demand.share - a.demand.share);
            const landText = Object.entries(LANDS).filter(([key, [bit]]) => key !== 'open' && chosen.region.lands & bit).map(([key, , ]) => `${LANDS[key][1]} ${percent(chosen.region.land[key].length / chosen.region.points.length)}`).join(', ');
            parts.push(
                el('p', { className: 'mko-muted' }, `Landschap in de buurt: ${landText || 'geen water, zee of natuur van betekenis'}. ${chosen.posts.length} gebouwen in deze regio. ${chosen.missions} meldingssoorten ${chosen.posts.some(p => p.enabled) ? 'kunnen hier ontstaan met de gebouwen die je er hebt' : 'kun je krijgen met al je gebouwen samen; in deze regio heb je nog niets in dienst'}.`),
                table(['Eenheid', 'Oordeel', 'Gebied gedekt', 'Aantal', 'Gevraagd door', 'Norm'], units.map(u => el('tr', {},
                    el('td', {}, el('button', { type: 'button', className: 'mko-link', onclick: () => { state.unit = u.unit.key; body.scrollTop = 0; render(); } }, u.unit.name)),
                    levelCell(u.level),
                    el('td', {}, areaText(u)),
                    el('td', {}, u.unit.homes || !u.area.length ? '' : `${u.have} van ${u.need}${u.waiting ? ` (+${u.waiting} buiten dienst)` : ''}`),
                    el('td', {}, u.unit.homes ? '' : u.demand.asks ? `${u.demand.asks} ${u.demand.asks === 1 ? 'melding' : 'meldingen'}, zwaarste vraagt ${u.demand.top}` : 'geen melding'),
                    el('td', { className: 'mko-nowrap' }, `${u.norm.km} km${u.unit.homes ? '' : `, ${u.norm.times * landFactor(chosen.region, u.unit)}x`}`)))));
        }
        return parts;
    };

    const coverMissing = model => {
        const label = ([k, x]) => `${PREREQ[k].map(q => (typeof q === 'number' ? BASE.b[q] : q)).join(' of ')} (${x.min} nodig, je hebt ${model.counts[k]})`;
        const units = UNITS.filter(u => !normOf(u).off && !u.types.some(t => model.owned.get(t))).map(u => {
            const asks = model.list.filter(x => demandOf(x.m, u) > 0);
            const now = asks.filter(x => x.possible).length;
            const lacking = new Map();
            asks.filter(x => !x.possible).forEach(x => x.lacking.forEach(([k, n]) => { const q = lacking.get(k) ?? { n: 0, min: Infinity }; lacking.set(k, { n: q.n + 1, min: Math.min(q.min, +n) }); }));
            const homes = [...new Set(u.types.flatMap(t => (HOME[t] ?? [0, 17]).map(h => {
                const ext = extensionFor(t, h);
                return `${BASE.b[h]}${ext ? ` met ${ext}` : ''}`;
            })))];
            return { u, now, later: asks.length - now, lacking: [...lacking].sort((a, b) => b[1].n - a[1].n).slice(0, 2).map(label), homes };
        }).filter(x => x.now || x.later).sort((a, b) => b.now - a.now || b.later - a.later);
        const have = new Set(model.posts.map(p => p.home));
        const homes = Object.entries(BASE.b).filter(([id]) => !have.has(+id) && !['1', '10', '14', '15'].includes(id));
        const built = new Map();
        model.posts.forEach(p => p.planned.forEach(name => built.set(`${p.raw}:${name}`, true)));
        const extensions = [...new Set(EXTENSIONS.filter(([ids, name]) => ids.some(id => have.has(id)) && !ids.some(id => built.has(`${id}:${name}`)))
            .map(([ids, name]) => `${name} (${BASE.b[ids[0]]})`))];
        return [
            el('p', { className: 'mko-muted' }, 'Wat je nergens in het land hebt. "Nu" telt meldingen die je met je huidige gebouwen al kunt krijgen. "Later" telt meldingen die pas komen als je aan de voorwaarde voldoet, dus zonder die uitbreiding heb je de eenheid nog niet nodig.'),
            el('h3', {}, `Eenheden: ${units.length}`),
            units.length ? table(['Eenheid', 'Nu gevraagd', 'Later', 'Komt pas na', 'Kan staan bij'], units.map(x => el('tr', {},
                el('td', {}, x.u.name), el('td', { className: x.now ? 'mko-bad' : '' }, `${x.now} ${x.now === 1 ? 'melding' : 'meldingen'}`), el('td', {}, String(x.later)),
                el('td', {}, x.lacking.join(', ')), el('td', {}, x.homes.join(', '))))) : el('p', { className: 'mko-good' }, 'Je hebt van elke eenheid minstens één voertuig.'),
            el('h3', {}, `Gebouwen: ${homes.length}`),
            el('p', {}, homes.map(([, name]) => name).join(', ') || 'Je hebt elk gebouwtype.'),
            el('h3', {}, `Uitbreidingen: ${extensions.length}`),
            el('p', {}, extensions.join(', ') || 'Je hebt elke uitbreiding voor voertuigen minstens één keer.'),
        ];
    };

    const coverLayout = model => {
        const centers = buildings.filter(b => b.building_type === 1).map(b => ({ id: b.id, caption: b.caption, region: null }));
        centers.forEach(c => (c.region = dispatchRegion(c)));
        const byId = new Map(centers.map(c => [c.id, c]));
        const spread = list => {
            const count = new Map();
            list.forEach(p => count.set(p.region?.name ?? 'Buiten Nederland', (count.get(p.region?.name ?? 'Buiten Nederland') ?? 0) + 1));
            return [...count].sort((a, b) => b[1] - a[1]).map(([name, n]) => `${name} ${n}`).join(', ');
        };
        const pick = c => {
            const own = load('coverage').dispatch?.[c.id];
            const option = (value, text) => el('option', { value, selected: (own ?? 'auto') === value }, text);
            return el('select', { 'aria-label': `Regio van ${c.caption}`, onchange: e => {
                const value = e.target.value;
                saveCoverage(x => {
                    x.dispatch ??= {};
                    if (value === 'auto') delete x.dispatch[c.id];
                    else x.dispatch[c.id] = value;
                });
            } }, option('auto', `Automatisch (${own === undefined ? c.region?.name ?? 'geen regio' : 'op naam'})`), option('', 'Geen regio (landelijk of functie)'), ...REGIONS.map(r => option(r.name, r.name)));
        };
        const groups = new Map();
        let edge = 0;
        model.posts.forEach(p => {
            const center = byId.get(p.dispatch);
            if (!p.region || !center?.region || center.region === p.region) return;
            // De grenzen zijn vereenvoudigd: vlak bij de grens geen oordeel.
            if (kmToBorder(p, center.region) < 1.5) return void edge++;
            const key = `${center.id}>${p.region.name}`;
            if (!groups.has(key)) groups.set(key, { center, region: p.region, posts: [] });
            groups.get(key).posts.push(p);
        });
        const loose = model.posts.filter(p => !byId.has(p.dispatch));
        const to = region => centers.filter(c => c.region === region).map(c => c.caption).join(' of ');
        const list = posts => el('ul', {}, ...posts.sort((a, b) => a.name.localeCompare(b.name, 'nl')).map(p => el('li', {}, link(`/buildings/${p.id}`, p.name))));
        return [
            el('p', { className: 'mko-muted' }, 'De dekking rekent met de plek van een gebouw op de kaart, niet met de meldkamer. Hier zie je of je indeling daarbij past. Meldkamers zonder regio, zoals een landelijke dienst, worden niet beoordeeld. Overzetten doe je zelf in het spel.'),
            table(['Meldkamer', 'Hoort bij regio', 'Gebouwen', 'Die liggen in'], centers.map(c => {
                const own = model.posts.filter(p => p.dispatch === c.id);
                return el('tr', {}, el('td', {}, link(`/buildings/${c.id}`, c.caption)), el('td', {}, pick(c)), el('td', {}, String(own.length)), el('td', {}, spread(own)));
            })),
            el('h3', {}, `Gebouwen in een andere regio dan hun meldkamer: ${[...groups.values()].reduce((n, g) => n + g.posts.length, 0)}`),
            ...[...groups.values()].sort((a, b) => b.posts.length - a.posts.length).map(g => foldable(`layout:${g.center.id}:${g.region.name}`, { className: 'mko-fold' },
                `${g.posts.length} van ${g.center.caption} liggen in ${g.region.name}: ${to(g.region) ? `horen bij ${to(g.region)}` : 'daar heb je nog geen meldkamer voor'}`, list(g.posts))),
            edge ? el('p', { className: 'mko-muted' }, `${edge} gebouwen vlak bij een regiogrens zijn niet beoordeeld.`) : '',
            loose.length ? foldable('layout:loose', { className: 'mko-fold' }, `Zonder meldkamer: ${loose.length}`, list(loose)) : '',
        ];
    };

    const coverPois = model => {
        const intro = el('p', { className: 'mko-muted' }, 'Dekking kijkt naar heel Nederland: het hele gebied, het landschap en de vliegvelden, ook waar je geen POI hebt. Je eigen POI\'s zijn een extra controle op plekken waar zeker meldingen kunnen komen. Ze staan als ruitje op de kaart in Dekking, zodra je daar een eenheid kiest.');
        if (!pois) return [el('p', { className: poiError ? 'mko-bad' : '' }, poiError || 'POI\'s ophalen...')];
        const chosen = model.regions.find(r => r.region.name === state.region) ?? null;
        const mine = chosen ? chosen.region.pois : model.pois;
        const placed = new Set(mine.map(p => p.caption));
        const withPlace = new Map();
        model.list.forEach(x => placesOf(x.m).forEach(place => {
            if (!withPlace.has(place)) withPlace.set(place, []);
            withPlace.get(place).push(x);
        }));
        const amount = place => (withPlace.get(place) ?? []).filter(x => x.possible).length;
        const rows = [...placed].map(caption => {
            const list = mine.filter(p => p.caption === caption);
            const late = UNITS.filter(u => !normOf(u).off && model.placesFor.get(u.key).has(caption)).map(u => {
                const { km } = normOf(u);
                const at = model.unitAt.get(u.key).filter(x => x.n);
                return { u, km, n: list.filter(p => !at.some(x => kmBetween(p, x.post) <= km)).length };
            }).filter(x => x.n).sort((a, b) => b.n - a.n);
            return { caption, list, late, missions: amount(caption) };
        }).sort((a, b) => b.late.length - a.late.length || b.list.length - a.list.length);
        const lateText = r => r.late.map(x => `${x.u.name}${r.list.length > 1 ? ` (${x.n} van ${r.list.length})` : ''}`);
        const missing = [...withPlace.keys()].filter(p => !placed.has(p)).map(p => ({ p, n: amount(p), later: withPlace.get(p).length - amount(p) })).sort((a, b) => b.n - a.n || b.later - a.later);
        const hints = (chosen ? [chosen] : model.regions).filter(d => d.posts.length).flatMap(({ region }) =>
            [[8, 'bos, heide of duinen', ['Bos', 'Duinen']], [1, 'water', ['Meer', 'Rivier', 'Sloot', 'Jachthaven', 'Pontsteiger']], [4, 'kust', ['Strand', 'Strandopgang', 'Duinen']]]
                .filter(([bit, , names]) => region.lands & bit && !region.pois.some(p => names.includes(p.caption)))
                .map(([, land, names]) => el('li', {}, `${region.name} heeft ${land}, maar nog geen POI van het type ${names.slice(0, 3).join(', ')}.`)));
        return [
            intro,
            poisTotal > pois.length ? el('p', { className: 'mko-warn' }, `Het spel gaf ${pois.length} van je ${poisTotal} POI's door; de rest telt nog niet mee.`) : '',
            el('h3', {}, `${chosen ? chosen.region.name : 'Heel Nederland'}: ${mine.length} eigen POI's`),
            rows.length ? table(['POI', 'Aantal', 'Meldingen', 'Te ver weg volgens je normen'], rows.map(r => {
                const texts = lateText(r);
                return el('tr', {}, el('td', {}, r.caption), el('td', {}, String(r.list.length)), el('td', {}, String(r.missions)),
                    texts.length ? el('td', {}, texts.length > 4 ? foldable(`poi:${r.caption}`, {}, `${texts.length} eenheden, zoals ${texts[0]}`, texts.join(', ')) : texts.join(', '))
                        : el('td', { className: 'mko-good' }, '✓ Alles binnen bereik'));
            })) : el('p', {}, 'Hier heb je nog geen eigen POI\'s.'),
            hints.length ? el('h3', {}, 'Hier past nog een POI bij het landschap') : '',
            hints.length ? el('ul', {}, ...hints) : '',
            el('h3', {}, `POI-typen die je ${chosen ? 'hier niet' : 'nergens'} hebt: ${missing.length}`),
            missing.length ? table(['POI', 'Meldingen die erbij horen', 'Later, na uitbreiden'], missing.map(x => el('tr', {}, el('td', {}, x.p), el('td', {}, String(x.n)), el('td', {}, String(x.later))))) : '',
        ];
    };

    const coverNorms = () => {
        const field = (unit, key, min) => el('input', { type: 'number', min, max: key === 'km' ? MAX_KM : 99, step: key === 'km' ? 1 : 0.5, value: normOf(unit)[key], 'aria-label': `${unit.name}: ${key === 'km' ? 'afstand in km' : 'meldingen tegelijk'}`, onchange: e => {
            const value = +e.target.value;
            saveCoverage(x => {
                x.norms ??= {};
                x.norms[unit.key] = { ...x.norms[unit.key] };
                // Leeg of ongeldig: terug naar de standaard.
                if (e.target.value === '' || !(value >= min)) delete x.norms[unit.key][key];
                else x.norms[unit.key][key] = key === 'km' ? Math.min(MAX_KM, value) : value;
            });
        } });
        return [
            el('p', { className: 'mko-muted' }, 'Een regio is op orde als 90% van het gebied binnen de afstand ligt, minstens 90% van je eigen POI\'s die erom vragen ook, geen enkele plek verder dan 60 km van zo\'n eenheid ligt en je genoeg voertuigen hebt. Een afstand boven 60 km kun je niet invullen. De afstand is hemelsbreed, over de weg is het dus verder. Het aantal is wat 9 van de 10 meldingen in die regio vragen, keer het aantal zware meldingen dat je tegelijk wilt aankunnen. Bij bovenregionale eenheden tellen ook voertuigen buiten de regio mee. Eenheden voor water, kust en natuurbrand worden alleen beoordeeld waar dat landschap ligt. Beslaat het minstens 30% van de regio, dan rekent het script met twee keer zoveel meldingen tegelijk.'),
            el('p', {}, el('button', { type: 'button', onclick: () => saveCoverage(x => delete x.norms) }, 'Alle normen terug naar standaard')),
            table(['Eenheid', 'Groep', 'Waar nodig', 'Afstand (km)', 'Zware meldingen tegelijk', 'Meetellen'], ALL_UNITS.map(u => el('tr', {},
                el('td', {}, u.name), el('td', {}, TIERS[u.tier]?.[0] ?? 'Gebouw'), el('td', {}, AIRPORT.has(u.key) ? 'vliegvelden' : landOf(u)?.[2] ?? 'overal'), el('td', {}, field(u, 'km', 1)), el('td', {}, u.homes ? '' : field(u, 'times', 0.5)),
                el('td', {}, el('input', { type: 'checkbox', checked: !normOf(u).off, 'aria-label': `${u.name} meetellen`, onchange: e => {
                    const off = !e.target.checked;
                    saveCoverage(x => {
                        x.norms ??= {};
                        x.norms[u.key] = { ...x.norms[u.key], off };
                    });
                } }))))),
        ];
    };

    const coverView = () => {
        if (!buildings.length) return [el('p', {}, busy ? 'Gebouwen en voertuigen ophalen...' : error || 'Nog geen gegevens.')];
        const problem = missionError ? el('p', { className: 'mko-bad' }, missionError) : null;
        if (!missions) return [problem ?? el('p', {}, 'Meldingenlijst ophalen...')];
        const model = coverModel();
        const views = { map: coverOverview, missing: coverMissing, layout: coverLayout, pois: coverPois, norms: coverNorms };
        return [problem, ...views[state.coverView](model)].filter(Boolean);
    };

    function render() {
        // De spelpagina weet of de donkere stijl aanstaat en geeft dat door aan het eigen venster.
        const dark = standalone ? !!load('theme').dark : document.body.classList.contains('dark');
        if (!standalone && !!load('theme').dark !== dark) save('theme', { dark });
        host.className = `${dark ? 'dark' : ''}${standalone ? ' standalone' : ''}`;
        const { posts, all, unknown } = calculate();
        const doneCount = Object.values(load('people')).filter(x => x.end <= Date.now() && !x.hidden).length;
        const urgent = posts.filter(p => p.level === 2).length;
        const labels = [error && 'fout', urgent && `${urgent} tekort`, doneCount && `${doneCount} klaar met opleiding`].filter(Boolean);
        button.textContent = labels.length ? `Overzicht (${labels.join(', ')})` : 'Overzicht';
        button.className = doneCount ? 'mko-alert' : '';
        if (standalone) document.title = `${doneCount ? `(${doneCount}) ` : ''}Meldkamer Overzicht`;
        if (panel.hidden) return;

        status.textContent = busy ? 'Bezig met ophalen...'
            : error || (storageFull && 'Bewaren mislukt: de opslag van je browser voor deze site is vol.') || (fetchedAt ? `Bijgewerkt om ${new Date(fetchedAt).toLocaleTimeString('nl-NL')}` : '');
        status.className = (error || storageFull) && !busy ? 'mko-bad' : 'mko-muted';
        const running = schoolingBox(all);
        const staleCount = posts.filter(p => p.stale).length;
        const counts = { posts: [urgent && `${urgent} tekort`, staleCount && `${staleCount} opnieuw inlezen`].filter(Boolean).join(', '), trainings: [runningTotal && `${runningTotal} lopend`, doneCount && `${doneCount} klaar`].filter(Boolean).join(', '), presets: presets && missions && comparePresets().add.filter(r => !r.ignored).length };
        TABS.forEach(([id, label], i) => {
            tabButtons[i].textContent = counts[id] ? `${label} (${counts[id]})` : label;
            tabButtons[i].setAttribute('aria-selected', String(id === state.tab));
        });
        postsBar.hidden = state.tab !== 'posts';
        presetBar.hidden = state.tab !== 'presets';
        coverBar.hidden = state.tab !== 'cover';
        if (state.tab === 'cover') {
            coverButtons.forEach(([id, b]) => b.setAttribute('aria-pressed', String(id === state.coverView)));
            const map = state.coverView === 'map';
            regionSelect.hidden = !map && state.coverView !== 'pois';
            unitSelect.hidden = !map;
            freeLabel.hidden = !map || !state.region;
            const option = (current, value, text) => el('option', { value, selected: value === current }, text);
            regionSelect.replaceChildren(option(state.region, '', 'Heel Nederland'), ...REGIONS.map(r => option(state.region, r.name, r.name)));
            unitSelect.replaceChildren(option(state.unit, '', 'Alle eenheden'), ...ALL_UNITS.map(u => option(state.unit, u.key, u.name)));
        }
        if (state.tab !== 'posts') {
            const top = body.scrollTop;
            const boxes = [doneBox(all), running].filter(Boolean);
            body.replaceChildren(...(state.tab === 'cover' ? coverView() : state.tab === 'presets' ? presetView()
                : boxes.length ? boxes : [el('p', {}, 'Er lopen nu geen opleidingen en er is niemand klaar om toe te wijzen.')]));
            body.scrollTop = top;
            return;
        }
        fillSelect(dispatchSelect, 'Alle meldkamers', posts.map(p => p.dispatch), state.dispatch);
        fillSelect(typeSelect, 'Alle gebouwtypen', posts.map(p => p.type), state.type);

        const shown = posts
            .filter(p =>
                (!state.dispatch || p.dispatch === state.dispatch) &&
                (!state.type || p.type === state.type) &&
                (!state.shortOnly || p.level > 0 || p.stale || p.misplaced.length || p.idle.some(x => x.courses.some(c => p.freeSeats[c]))) &&
                (!state.waitOnly || p.hasLater) &&
                (!state.idleOnly || p.idle.length || p.misplaced.length) &&
                (!state.hiringOnly || p.hiringShort === 2) &&
                (!state.staleOnly || p.stale) &&
                (!state.text || [p.name, ...p.vehicles.flatMap(v => [v.name, v.type, v.own ?? ''])]
                    .some(t => t.toLowerCase().includes(state.text))))
            .sort((a, b) => {
                const x = sortValue(a, state.sort), y = sortValue(b, state.sort);
                const order = typeof x === 'string' ? x.localeCompare(y, 'nl', { numeric: true }) : x - y;
                return order * state.dir || a.name.localeCompare(b.name, 'nl', { numeric: true });
            });

        // Alleen posten waar opleidingen ertoe doen en waarvan de gegevens ontbreken of verouderd zijn.
        const old = p => !!p.learned && !p.learned.trained && Object.keys(p.learned.counts).length > 0;
        // Er is toegewezen of verplaatst sinds het inlezen. Mag meteen opnieuw, als de vorige poging lukte.
        const moved = p => p.idle.length + p.misplaced.length > 0 && p.changes.length > 0 && p.learned.at >= (readNow.get(p.id) ?? 0) - 60 * 1000;
        const freeTotal = p => Object.values(p.freeSeats).some(n => n > 0);
        const outdated = p =>
            !p.learned || old(p) || p.stale || p.learned.reread || p.learned.staff !== p.staff ||
            p.people.some(x => x.end <= Date.now() && x.end > p.learned.at);
        queue = shown
            .filter(p => moved(p) || ((p.stale || p.learned?.reread || p.hasLater || old(p) || Object.keys(p.needs).length) && !justRead(p.id) && outdated(p)))
            .sort((a, b) => b.stale - a.stale || !!a.learned - !!b.learned || freeTotal(b) - freeTotal(a) || a.name.localeCompare(b.name, 'nl', { numeric: true }));
        nextButton.disabled = reading || !queue.length;
        nextButton.textContent = queue.length ? `Lees volgende post in (nog ${queue.length})` : 'Alle posten ingelezen';

        const head = el('tr', {}, ...COLUMNS.map(([key, label]) =>
            el('th', {}, el('button', { type: 'button', onclick: () => {
                state.dir = state.sort === key ? -state.dir : key === 'name' || key === 'type' ? 1 : -1;
                state.sort = key;
                render();
            } }, label + (state.sort === key ? (state.dir > 0 ? ' ▲' : ' ▼') : '')))));

        const rows = shown.flatMap(p => {
            const open = state.open.has(p.id);
            const row = el('tr', { className: `mko-l${p.level}` },
                el('td', {},
                    el('button', { type: 'button', 'aria-expanded': String(open), title: 'Voertuigen tonen', onclick: () => {
                        open ? state.open.delete(p.id) : state.open.add(p.id);
                        render();
                    } }, open ? '−' : '+'), ' ', link(`/buildings/${p.id}`, p.name),
                    p.stale ? el('div', { className: 'mko-warn' }, `⚠ Gewijzigd, ${Math.floor((Date.now() - p.learned.at) / DAY)} dagen geleden ingelezen: ${p.changes.join(', ')}`) : null),
                el('td', {}, p.type),
                el('td', { className: p.staff < p.min ? 'mko-bad' : p.staff < p.max ? 'mko-warn' : '' },
                    `${p.staff}${p.target ? ` (doel ${p.target})` : ''}`),
                el('td', {}, `${p.min} / ${p.max}${p.incomplete ? ' + onbekend' : ''}`),
                el('td', {}, hiringCell(p)),
                el('td', {}, `${p.vehicles.length}${p.outOfService ? ` (${p.outOfService} buiten dienst)` : ''}`),
                el('td', { className: p.underAssigned ? 'mko-warn' : '' }, String(p.underAssigned)),
                el('td', {}, trainingCell(p)));
            return open ? [row, detailRow(p)] : [row];
        });

        const scroll = body.scrollTop;
        body.replaceChildren(
            ...[staleNotice(staleCount), unknownBox(unknown),
                el('p', { className: 'mko-muted' },
                    `${shown.length} van ${posts.length} posten. Rood: te weinig personeel of opleidingen voor de minimale bezetting. Oranje: niet alles is vol te bezetten of er is een onbekend type. Een voertuig met een opleidingseis telt pas als vol wanneer de hele bemanning is opgeleid. Voertuigen buiten dienst (status 6) tellen mee bij het benodigde personeel en in het tekort aan opleidingen. Bij Werving zie je een waarschuwing als er personeel nodig is en de werving niet aanstaat.`),
                el('table', {}, el('thead', {}, head), el('tbody', {}, ...rows))].filter(Boolean));
        body.scrollTop = scroll;
    }

    if (standalone && state.tab === 'presets') loadPresets();
    if (standalone && state.tab === 'cover') loadCover();
    refresh().then(notifyDone);
    setInterval(notifyDone, 30 * 1000);
    if (standalone) {
        const update = () => {
            if (document.hidden) return;
            if (Date.now() - fetchedAt > MAX_AGE) refresh();
            if (state.tab === 'presets') loadPresets();
            if (state.tab === 'cover' && (Date.now() - missionsAt > 12 * HOUR || Date.now() - poisTriedAt > HOUR)) loadCover();
        };
        setInterval(update, 30 * 1000);
        document.addEventListener('visibilitychange', update);
    }
})();
