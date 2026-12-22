
const SUPABASE_URL = 'https://yseaujinbdwxpcelsywr.supabase.co';
const SUPABASE_KEY = 'sb_publishable_7uC727-tO92zxGsAwCqBnA_E9oX_Xw8';
const CAMPAGNE_URL = 'https://lumenox.github.io/CongesPrevisionnels/';
const ICS_BASE_URL = SUPABASE_URL + '/storage/v1/object/public/ics/';

const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  db: { schema: 'neuroplanning' }
});
_supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    showChangePassword();
  }
});

const ABS_TYPES = ['CA', 'CF', 'Ens', 'Rech', 'Autre'];

const COLUMNS = [
  { key: 'date',       label: 'Date',     group: 'meta'   },
  { key: 'heure',      label: 'Heure',    group: 'meta'   },
  { key: 'C_Periph',   label: 'C.Périph', group: 'neurog' },
  { key: 'C_Cogn',     label: 'C.Cogn',  group: 'neurog' },
  { key: 'C_sup',      label: 'C.Sup',   group: 'neurog' },
  { key: 'C_int1',     label: 'C.int1',   group: 'neurog' },
  { key: 'C_int2',     label: 'C.int2',   group: 'neurog' },
  { key: 'HDJ1',       label: 'HDJ 1',   group: 'hdj'    },
  { key: 'HDJ2',       label: 'HDJ 2',   group: 'hdj'    },
  { key: 'HDJ3',       label: 'HDJ 3',   group: 'hdj'    },
  { key: 'HDJ_int1',   label: 'HDJint1',   group: 'hdj'    },
  { key: 'HDJ_int2',   label: 'HDJint2',   group: 'hdj'    },
  { key: 'UNV1',       label: 'UNV 1',   group: 'unv'    },
  { key: 'UNV2',       label: 'UNV 2',   group: 'unv'    },
  { key: 'UNV_int1',    label: 'UNVint1',   group: 'unv'    },
  { key: 'UNV_int2',    label: 'UNVint2',   group: 'unv'    },
  { key: 'USI1',       label: 'USI 1',   group: 'usi'    },
  { key: 'USI2',       label: 'USI 2',   group: 'usi'    },
  { key: 'USI_int1',       label: 'USIint1',   group: 'usi'    },
  { key: 'USI_int2',       label: 'USIint2',   group: 'usi'    },
  { key: 'BIPv',       label: 'BIP v',   group: 'bip'    },
  { key: 'BIPng',      label: 'BIP ng',  group: 'bip'    },
  { key: 'BIP_int',      label: 'BIPint',  group: 'bip'    },
  { key: 'SAU',        label: 'SAU',  group: 'bip'    },
  { key: 'Garde',      label: 'Garde',   group: 'garde'  },
  { key: 'Garde_int',      label: 'GardeInt',   group: 'garde'  },
  { key: 'Astr',       label: 'Astr',    group: 'garde'  },
  { key: 'Astr_int',       label: 'AstrInt',    group: 'garde'  },
  { key: 'ReposGarde', label: 'R.Garde', group: 'repos'  },
  { key: 'BOX1',       label: 'BOX 1',   group: 'box'    },
  { key: 'BOX2',       label: 'BOX 2',   group: 'box'    },
  { key: 'BOX3',       label: 'BOX 3',   group: 'box'    },
  { key: 'BOX4',       label: 'BOX 4',   group: 'box'    },
  { key: 'BOX5',       label: 'BOX 5',   group: 'box'    },
  { key: 'BOX6',       label: 'BOX 6',   group: 'box'    },
  { key: 'BOX7',       label: 'BOX 7',   group: 'box'    },
  { key: 'BOX8',       label: 'BOX 8',   group: 'box'    },
  { key: 'BOX9',       label: 'BOX 9',   group: 'box'    },
];

const GROUP_LABELS = { neurog:'NeuroG', hdj:'HDJ', unv:'UNV', usi:'USI', bip:'BIP', garde:'Garde', repos:'R.Garde', box:'BOX' };
const GROUP_COLORS = { neurog:'#FFF396', hdj:'#C9F07A', unv:'#F0D37A', usi:'#F07AB5', bip:'#FFA89C', garde:'#E08924', repos:'#F0FBFF', box:'#94a3b8' };
const CONFLICT_IGNORE_COLS = ['Garde', 'SAU'];

const groupMap   = {};
COLUMNS.filter(c => c.group !== 'meta').forEach(col => {
  if (!groupMap[col.group]) groupMap[col.group] = [];
  groupMap[col.group].push(col.key);
});
const DOCTOR_COLS = COLUMNS.filter(c => c.group !== 'meta').map(c => c.key);
const visibleCols = {};
COLUMNS.forEach(col => { visibleCols[col.key] = true; });


const ABS_TYPE_COLORS = { CA:'#93c5fd', CF:'#c084fc', Ens:'#6ee7b7', Rech:'#fbbf24', Autre:'#f87171' };


// Colonnes membres de la clé primaire de planning : NOT NULL, une cellule vide s'écrit ''
const NOT_NULL_COLS = ['C_Periph','C_Cogn','C_sup','UNV1','UNV2','USI1','USI2','BIPv','BIPng','Garde','BOX1','BOX2'];


// ══════════════════════════════════════════════════════════════════
// ONGLET SECRÉTARIAT
// ══════════════════════════════════════════════════════════════════

// Constantes du pattern de rotation — à ajuster selon le service
const SECR_ROTATION_EVERY_WEEKS  = 5;  // toutes les combien de semaines une période salle revient
const SECR_ROTATION_DURATION_WEEKS = 5; // durée d'une période salle

// Jours fériés français (à compléter chaque année)
const JOURS_FERIES = new Set([
  '2025-01-01','2025-04-21','2025-05-01','2025-05-08','2025-05-29',
  '2025-06-09','2025-07-14','2025-08-15','2025-11-01','2025-11-11','2025-12-25',
  '2026-01-01','2026-04-06','2026-05-01','2026-05-08','2026-05-14',
  '2026-05-25','2026-07-14','2026-08-15','2026-11-01','2026-11-11','2026-12-25',
]);

const BOX_COLS = ['BOX1','BOX2','BOX3','BOX4','BOX5','BOX6','BOX7','BOX8','BOX9'];

// Nom du fichier d'audit, dans le même dossier que ce fichier
const TOOL_BOX_URL = 'tools/index_tools.html';
// Colonnes considérées comme "salle" (hors BOX et consultations externes)
const SALLE_COLS = ['C_Periph','C_Cogn', 'UNV1','UNV2','USI1','USI2','HDJ1','HDJ2','HDJ3'];
