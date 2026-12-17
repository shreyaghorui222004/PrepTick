const EXPLICIT_COMPANY_DOMAINS: Record<string, string> = {
  slack: 'slack.com',
  splunk: 'splunk.com',
  goibibo: 'goibibo.com',
  'credit suisse': 'credit-suisse.com',
  qubole: 'qubole.com',
  rivigo: 'rivigo.com',
  accolite: 'accolite.com',
  apisero: 'apisero.com',
  jabong: 'jabong.com',
  zenefits: 'zenefits.com',
  '6sense': '6sense.com',
  akridata: 'akridata.io',
  appzen: 'appzen.com',
  couchbase: 'couchbase.com',
  hive: 'thehive.ai',
  multiplier: 'usemultiplier.com',
  'nexthop ai': 'nexthop.ai',
  socure: 'socure.com',
  thena: 'thena.ai',
  zinier: 'zinier.com',
  acceldata: 'acceldata.io',
  'freight tiger': 'freighttiger.com',
  idfy: 'idfy.com',
  lentra: 'lentra.ai',
  'm2p fintech': 'm2pfintech.com',
  mindtickle: 'mindtickle.com',
  'neysa networks': 'neysa.ai',
  'perfios software solutions': 'perfios.com',
  sprinto: 'sprinto.com',
  spyne: 'spyne.ai',
  testsigma: 'testsigma.com',
  unbxd: 'unbxd.com',
  yubi: 'go-yubi.com',
  zenoti: 'zenoti.com',
  aryaka: 'aryaka.com',
  bigbasket: 'bigbasket.com',
  bookmyshow: 'bookmyshow.com',
  'campaign monitor': 'campaignmonitor.com',
  ctera: 'ctera.com',
  forescout: 'forescout.com',
  g2: 'g2.com',
  ironclad: 'ironcladapp.com',
  ixigo: 'ixigo.com',
  lookout: 'lookout.com',
  'nimble storage': 'nimblestorage.com',
  physicswallah: 'pw.live',
  'plex systems': 'plex.com',
  qwilt: 'qwilt.com',
  'riverbed technology': 'riverbed.com',
  trifacta: 'trifacta.com',
  unacademy: 'unacademy.com',
  apna: 'apna.co',
  blackbuck: 'blackbuck.com',
  'captain fresh': 'captainfresh.com',
  classplus: 'classplusapp.com',
  dehaat: 'agrevolution.in',
  dezerv: 'dezerv.in',
  'drip capital': 'dripcapital.com',
  easebuzz: 'easebuzz.in',
  'exponent energy': 'exponent.energy',
  homelane: 'homelane.com',
  jumbotail: 'jumbotail.com',
  medibuddy: 'medibuddy.in',
  moneyview: 'moneyview.in',
  mudrex: 'mudrex.com',
  'newton school': 'newtonschool.co',
  niyo: 'goniyo.com',
  scaler: 'scaler.com',
  snabbit: 'snabbit.com',
  'stable money': 'stablemoney.in',
  teachmint: 'teachmint.com',
  vedantu: 'vedantu.com',
  wibmo: 'wibmo.com',
  zolve: 'zolve.com',
  'kore.ai': 'kore.ai',
  uniphore: 'uniphore.com',
  ema: 'ema.co',
  'wispr flow': 'wisprflow.ai',
  satsure: 'satsure.co',
  'privasapien technologies': 'privasapien.com',
  'secure blink': 'secureblink.com',
  storyvord: 'storyvord.com',
  'voicing ai': 'voicing.ai',
  'truefan ai': 'truefan.ai',
  'pramaana labs': 'pramaanalabs.com',
  'deccan ai': 'deccan.ai',
  'hypernorm ai': 'hypernorm.ai',
  'dreamteam ai': 'dreamteam.ai',
  'soket ai': 'soket.ai',
  'equal ai': 'equal.in',
  'kapture cx': 'kapture.cx',
  gigaml: 'gigaml.com',
  truefoundry: 'truefoundry.com',
  bolna: 'bolna.dev',
  composio: 'composio.dev',
  '100ms': '100ms.live',
  'level ai': 'thelevel.ai',
  prodigal: 'prodigaltech.com',
  conversenow: 'conversenow.ai',
  tekion: 'tekion.com',
  lokal: 'getlokalapp.com',
  'mensa brands': 'mensabrands.com',
  spotdraft: 'spotdraft.com',
  atomicwork: 'atomicwork.com',
  openfx: 'openfx.com',
  bureau: 'bureau.id',
  cyble: 'cyble.com',
  gosats: 'gosats.io',
  dozee: 'dozee.health',
  'skyroot aerospace': 'skyroot.in',
  'agnikul cosmos': 'agnikul.in',
  'addverb technologies': 'addverb.com',
  'astrome technologies': 'astrome.co',
  'dhruva space': 'dhruvaspace.com',
  takeme2space: 'tm2.space',
  mamaearth: 'mamaearth.in',
  'crown castle': 'crowncastle.com',
  'interview kickstart': 'interviewkickstart.com',
  ansr: 'ansr.com',
  credgenics: 'credgenics.com',
  'data sutram': 'datasutram.com',
  dpdzero: 'dpdzero.com',
  entropik: 'entropik.io',
  entytle: 'entytle.com',
  facilio: 'facilio.com',
  fibr: 'fibr.ai',
  hypertrack: 'hypertrack.com',
  jifflenow: 'jifflenow.com',
  joveo: 'joveo.com',
  mihup: 'mihup.com',
  nurix: 'nurix.ai',
  portkey: 'portkey.ai',
  promptql: 'promptql.io',
  retainiq: 'retainiq.io',
  'scrut automation': 'scrut.io',
  sifthub: 'sifthub.io',
  simplismart: 'simplismart.ai',
  sirionlabs: 'sirion.ai',
  squadstack: 'squadstack.com',
  tessell: 'tessell.com',
  wizcommerce: 'wizcommerce.com',
};

const AVATAR_PALETTE = [
  '#4F46E5',
  '#0284C7',
  '#059669',
  '#D97706',
  '#E11D48',
  '#7C3AED',
  '#0D9488',
  '#2563EB',
];

const SUBDOMAIN_PREFIXES = [
  'careers.',
  'jobs.',
  'search.jobs.',
  'corporate.',
  'lifeat',
  'www.',
];

export function resolveCompanyDomain(name: string, careersUrl: string): string {
  const normalizedName = name.trim().toLowerCase();
  if (EXPLICIT_COMPANY_DOMAINS[normalizedName]) {
    return EXPLICIT_COMPANY_DOMAINS[normalizedName];
  }

  // If the company name itself is a domain (e.g. Neuron7.ai, CoRover.ai, Infra.Market)
  if (/^[a-z0-9-]+\.(ai|io|com|in|co|org|net|tech|dev|market)$/i.test(normalizedName)) {
    return normalizedName;
  }

  // If we have a direct non-Google-search URL, extract and normalize its hostname
  if (careersUrl && !careersUrl.includes('google.com/search')) {
    try {
      let host = new URL(careersUrl).hostname.toLowerCase();
      for (const prefix of SUBDOMAIN_PREFIXES) {
        if (host.startsWith(prefix)) {
          if (prefix === 'lifeat') {
            host = host.slice(prefix.length);
          } else {
            host = host.slice(prefix.length);
          }
        }
      }
      if (host && host !== 'linkedin.com') {
        return host;
      }
    } catch {
      // Fall through to slug heuristic
    }
  }

  // Skip guessing for unnamed stealth entries
  if (normalizedName.startsWith('unnamed ')) {
    return '';
  }

  const slug = normalizedName.replace(/[^a-z0-9]/g, '');
  if (!slug) return '';
  return `${slug}.com`;
}

export function getCompanyInitials(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9 ]/g, ' ').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return (cleaned || name).slice(0, 2).toUpperCase();
}

export function getCompanyAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}
