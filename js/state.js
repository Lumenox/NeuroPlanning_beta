

let currentUser         = null;
let allData             = [];
let absencesData        = [];
let currentFilteredRows = [];
let currentFilteredAbs  = [];
let pendingEdits        = {};
let editModeSnapshot    = {};  //permet d'éviter que confirmPlanningSelection, en supprimant directement l'ancienne valeur, on ait plus la possibilité de comparer si la nouvelle valeur est bien entrée...
let   pendingEditsAbs             =  {};
let isEditMode          = false;
let realtimeSub         = null;
let realtimeAbsSub      = null;
let doctorFilter        = null;
let activeInput         = null;
let listeMedecins       = [];
let absenceColNames     = [];
let acceptedConflicts   = {};
let conflictAcceptances = [];
let currentTab          = 'planning';
let absVisibleTypes     = new Set(ABS_TYPES);
let editingAbsenceId    = null;
let showInternes = false;
let isBrushMode = false;
let allAnnonces = [];
let conflictHorizonDays = 30;

let currentSandboxMeta = null;
let sandboxData = [];
let sandboxBaseline = [];
let pendingEditsSandbox = {};
let isSandboxEditMode   = false;
let sandboxConflicts = {}; // { sandboxRowId: { colKey: { realValue, baselineValue } } }
let isSandboxBrushMode = false;
let pendingPushDiff = []; // [{ sandboxRow, realRow, colKey, sandboxVal, realVal, hasConflict, conflictInfo }]

let rotationsWindow = null; // Variable globale dans la sandbox pour stocker la fenêtre ou iframe de l'outil
let rotationsToolKind = '';
