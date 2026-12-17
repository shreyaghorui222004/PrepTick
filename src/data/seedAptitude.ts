import {
  AptitudeSection,
  AptitudeStatus,
  CompanyPriority,
} from '../types/models';

export interface SeedAptitudeTopic {
  id: string;
  section: AptitudeSection;
  topic: string;
  tier: 1 | 2 | 3;
  priority: CompanyPriority;
  dayRange: string;
  status: AptitudeStatus;
  sortOrder: number;
}

type RawAptTuple = [
  section: AptitudeSection,
  topic: string,
  tier: 1 | 2 | 3,
  dayRange: string,
  status?: AptitudeStatus,
];

const RAW_APTITUDE: RawAptTuple[] = [
  // Quantitative Aptitude — Tier 1 (High Priority)
  ['Quant', 'Percentages', 1, 'Days 1–4'],
  ['Quant', 'Profit, Loss & Discount', 1, 'Days 5–7'],
  ['Quant', 'Ratio & Proportion', 1, 'Days 8–11', 'In Progress'],
  ['Quant', 'Averages', 1, 'Days 12–14'],
  ['Quant', 'Number System', 1, 'Days 15–18'],
  ['Quant', 'LCM & HCF', 1, 'Days 19–21'],
  ['Quant', 'Time & Work', 1, 'Days 22–25'],
  ['Quant', 'Time, Speed & Distance', 1, 'Days 26–28'],
  ['Quant', 'Simple & Compound Interest', 1, 'Days 29–32'],
  ['Quant', 'Data Interpretation', 1, 'Days 33–35'],
  // Quantitative Aptitude — Tier 2 (Medium Priority)
  ['Quant', 'Permutation & Combination', 2, 'Days 36–37'],
  ['Quant', 'Probability', 2, 'Days 39–40'],
  ['Quant', 'Mixtures & Alligation', 2, 'Days 41–42'],
  ['Quant', 'Partnership', 2, 'Days 43–44'],
  ['Quant', 'Problems on Ages', 2, 'Days 46–47'],
  ['Quant', 'Pipes & Cisterns', 2, 'Days 48–49'],
  ['Quant', 'Boats & Streams', 2, 'Days 50–51'],
  ['Quant', 'Algebra', 2, 'Days 53–54'],
  ['Quant', 'Quadratic Equations', 2, 'Days 55–56'],
  ['Quant', 'Geometry & Mensuration', 2, 'Days 57–58'],
  // Quantitative Aptitude — Tier 3 (Low Priority)
  ['Quant', 'Progressions', 3, 'Days 60–61'],
  ['Quant', 'Logarithms', 3, 'Days 62–63'],
  ['Quant', 'Coordinate Geometry', 3, 'Days 64–65'],
  ['Quant', 'Trigonometry', 3, 'Days 67–68'],
  ['Quant', 'Advanced Algebra', 3, 'Days 69–70'],

  // Logical Reasoning — Tier 1 (High Priority)
  ['Reasoning', 'Number Series', 1, 'Days 1–2'],
  ['Reasoning', 'Coding-Decoding', 1, 'Days 4–5'],
  ['Reasoning', 'Blood Relations', 1, 'Days 6–7'],
  ['Reasoning', 'Direction Sense', 1, 'Days 8–9'],
  ['Reasoning', 'Syllogisms', 1, 'Days 11–12'],
  ['Reasoning', 'Seating Arrangement', 1, 'Days 13–14'],
  ['Reasoning', 'Analogy', 1, 'Days 15–16'],
  ['Reasoning', 'Classification', 1, 'Days 18–19'],
  ['Reasoning', 'Statement & Conclusion', 1, 'Days 20–21'],
  ['Reasoning', 'Data Sufficiency', 1, 'Days 22–23'],
  // Logical Reasoning — Tier 2 (Medium Priority)
  ['Reasoning', 'Ranking & Order', 2, 'Days 25–26'],
  ['Reasoning', 'Odd One Out', 2, 'Days 27–28'],
  ['Reasoning', 'Alphabet Series', 2, 'Days 29–30'],
  ['Reasoning', 'Alphanumeric Series', 2, 'Days 32–33'],
  ['Reasoning', 'Missing Numbers', 2, 'Days 34–35'],
  ['Reasoning', 'Calendar', 2, 'Days 36–37'],
  ['Reasoning', 'Clock', 2, 'Days 39–40'],
  ['Reasoning', 'Venn Diagrams', 2, 'Days 41–42'],
  ['Reasoning', 'Mathematical Operations', 2, 'Days 43–44'],
  ['Reasoning', 'Puzzle-Based Reasoning', 2, 'Days 46–47'],
  // Logical Reasoning — Tier 3 (Low Priority)
  ['Reasoning', 'Cubes & Dice', 3, 'Day 48'],
  ['Reasoning', 'Mirror Images', 3, 'Day 49'],
  ['Reasoning', 'Water Images', 3, 'Day 50'],
  ['Reasoning', 'Paper Folding', 3, 'Day 51'],
  ['Reasoning', 'Paper Cutting', 3, 'Day 53'],
  ['Reasoning', 'Figure Matrix', 3, 'Day 54'],
  ['Reasoning', 'Embedded Figures', 3, 'Day 55'],

  // Verbal Ability — Tier 1 (High Priority)
  ['Verbal', 'Grammar (10 sub-topics)', 1, ''],
  ['Verbal', 'Error Detection', 1, ''],
  ['Verbal', 'Sentence Correction', 1, ''],
  ['Verbal', 'Vocabulary', 1, ''],
  ['Verbal', 'Synonyms & Antonyms', 1, ''],
  ['Verbal', 'Fill in the Blanks', 1, ''],
  ['Verbal', 'Para Jumbles', 1, ''],
  ['Verbal', 'Reading Comprehension', 1, ''],
  // Verbal Ability — Tier 2 (Medium Priority)
  ['Verbal', 'Sentence Completion', 2, ''],
  ['Verbal', 'Sentence Arrangement', 2, ''],
  ['Verbal', 'Cloze Test', 2, ''],
  ['Verbal', 'One-word Substitution', 2, ''],
  ['Verbal', 'Idioms & Phrases', 2, ''],
  ['Verbal', 'Spelling Correction', 2, ''],
  ['Verbal', 'Word Usage', 2, ''],
  ['Verbal', 'Vocabulary in Context', 2, ''],
  // Verbal Ability — Tier 3 (Low Priority)
  ['Verbal', 'Homophones', 3, ''],
  ['Verbal', 'Homonyms', 3, ''],
  ['Verbal', 'Word Formation', 3, ''],
  ['Verbal', 'Para Completion', 3, ''],
];

function tierToPriority(tier: 1 | 2 | 3): CompanyPriority {
  if (tier === 1) return 'High';
  if (tier === 2) return 'Medium';
  return 'Low';
}

export const SEED_APTITUDE_TOPICS: SeedAptitudeTopic[] = RAW_APTITUDE.map((item, idx) => {
  const [section, topic, tier, dayRange, status] = item;
  return {
    id: `apt_${String(idx + 1).padStart(3, '0')}`,
    section,
    topic,
    tier,
    priority: tierToPriority(tier),
    dayRange,
    status: status ?? 'Not Started',
    sortOrder: idx + 1,
  };
});
