export interface SeedResourceRecord {
  id: string;
  category: string;
  name: string;
  description: string;
  url: string;
  logoDomain: string;
  accentColor: string;
  isUnverified: boolean;
  sortOrder: number;
}

type RawResourceTuple = [
  category: string,
  name: string,
  description: string,
  url: string,
  logoDomain: string,
  accentColor: string,
  isUnverified?: boolean,
];

const RAW_RESOURCES: RawResourceTuple[] = [
  // Startup & AI Discovery
  ['Startup & AI Discovery', 'HiringCafe', 'Find job opportunities', 'https://hiring.cafe/', 'hiring.cafe', '#10B981'],
  ['Startup & AI Discovery', 'Wellfound', 'Find startup jobs', 'https://wellfound.com/', 'wellfound.com', '#F43F5E'],
  ['Startup & AI Discovery', 'Himalayas', 'Find remote jobs', 'https://himalayas.app/', 'himalayas.app', '#6366F1'],
  ['Startup & AI Discovery', 'Y Combinator', 'Find startup jobs', 'https://www.ycombinator.com/jobs', 'ycombinator.com', '#F97316'],
  ['Startup & AI Discovery', 'Indeed', 'Search jobs and internships', 'https://www.indeed.com/', 'indeed.com', '#2563EB'],
  ['Startup & AI Discovery', 'Glassdoor', 'Explore jobs and company reviews', 'https://www.glassdoor.com/', 'glassdoor.com', '#10B981'],
  ['Startup & AI Discovery', 'Internshala', 'Find internships and jobs', 'https://internshala.com/', 'internshala.com', '#0EA5E9'],
  ['Startup & AI Discovery', 'Grok', 'AI assistant', 'https://grok.com/', 'grok.com', '#94A3B8'],
  ['Startup & AI Discovery', 'Interviews by AI', 'AI interview preparation', 'https://interviewsby.ai/', 'interviewsby.ai', '#8B5CF6'],
  ['Startup & AI Discovery', 'BetaList', 'Discover upcoming startups · possible match', 'https://betalist.com/', 'betalist.com', '#EC4899'],
  ['Startup & AI Discovery', 'TrustMRR', 'Research and discover SaaS startups', 'https://trustmrr.com/', 'trustmrr.com', '#10B981'],
  ['Startup & AI Discovery', 'Microlaunch', 'Discover technology products', 'https://microlaunch.net/', 'microlaunch.net', '#34D399'],
  ['Startup & AI Discovery', 'Uneed', 'Discover daily product launches', 'https://www.uneed.best/', 'uneed.best', '#6366F1'],
  ['Startup & AI Discovery', 'Arrfounder', 'Discover products and founders', 'https://arrfounder.com/', 'arrfounder.com', '#0EA5E9'],
  ['Startup & AI Discovery', 'IdeaBrowser', 'Explore startup and business ideas', 'https://ideabrowser.com/', 'ideabrowser.com', '#34D399'],
  ['Startup & AI Discovery', 'Y Combinator Companies', 'Explore startups and founders', 'https://www.ycombinator.com/companies', 'ycombinator.com', '#F97316'],
  ['Startup & AI Discovery', 'YC Startup Jobs', 'Find startup internships and jobs', 'https://www.ycombinator.com/jobs', 'ycombinator.com', '#F97316'],
  ['Startup & AI Discovery', 'Product Hunt', 'Discover newly launched products', 'https://www.producthunt.com/', 'producthunt.com', '#EA580C'],
  ['Startup & AI Discovery', 'VentureBeat', 'AI and technology news', 'https://venturebeat.com/', 'venturebeat.com', '#EF4444'],
  ['Startup & AI Discovery', 'TechCrunch Startups', 'Startup and funding news', 'https://techcrunch.com/category/startups/', 'techcrunch.com', '#16A34A'],
  ['Startup & AI Discovery', 'Cursor', 'AI-powered development', 'https://cursor.com/', 'cursor.com', '#6366F1'],
  ['Startup & AI Discovery', 'Claude Code', 'AI coding agent', 'https://claude.com/product/claude-code', 'claude.ai', '#D97706'],
  ['Startup & AI Discovery', 'v0 by Vercel', 'AI-powered web development', 'https://v0.dev/', 'v0.dev', '#94A3B8'],
  ['Startup & AI Discovery', 'Loot Drop', 'Lessons from failed startups', 'https://loot-drop.io/', 'loot-drop.io', '#F43F5E'],
  ['Startup & AI Discovery', 'Fix My Itch by Razorpay', 'Real-world problems and startup ideas', 'https://razorpay.com/m/fix-my-itch', 'razorpay.com', '#2563EB'],
  ['Startup & AI Discovery', 'X — Startup Companies Search', 'Find startup companies on X', 'https://x.com/search?q=startup%20companies&src=typed_query', 'x.com', '#94A3B8'],
  ['Startup & AI Discovery', 'YC Companies — Google Sheets', 'Spreadsheet link not provided', 'https://www.google.com/search?q=YC+Companies+Google+Sheets', 'sheets.google.com', '#16A34A', true],

  // Coding practice
  ['Coding practice', 'LeetCode', 'Coding practice', 'https://leetcode.com/problemset/', 'leetcode.com', '#34D399'],
  ['Coding practice', 'GeeksforGeeks', 'Coding practice', 'https://www.geeksforgeeks.org/', 'geeksforgeeks.org', '#16A34A'],
  ['Coding practice', 'Codeforces', 'Coding practice', 'https://codeforces.com/', 'codeforces.com', '#3B82F6'],
  ['Coding practice', 'InterviewBit', 'Coding practice', 'https://www.interviewbit.com/', 'interviewbit.com', '#0EA5E9'],
  ['Coding practice', 'IndiaBIX', 'Coding practice', 'https://www.indiabix.com/', 'indiabix.com', '#22C55E'],

  // AI and interview preparation
  ['AI and interview preparation', 'ChatGPT', 'AI and interview preparation', 'https://chatgpt.com/', 'chatgpt.com', '#10B981'],
  ['AI and interview preparation', 'Claude', 'AI and interview preparation', 'https://claude.ai/', 'claude.ai', '#D97706'],
  ['AI and interview preparation', 'Perplexity', 'AI and interview preparation', 'https://www.perplexity.ai/', 'perplexity.ai', '#0EA5E9'],
  ['AI and interview preparation', 'Grok', 'AI and interview preparation', 'https://grok.com/', 'grok.com', '#94A3B8'],
  ['AI and interview preparation', 'Interviews by AI', 'AI and interview preparation · unverified link', 'https://www.google.com/search?q=Interviews+by+AI', 'interviewsby.ai', '#8B5CF6', true],

  // Startup discovery
  ['Startup discovery', 'BetaList', 'Startup discovery', 'https://betalist.com/', 'betalist.com', '#EC4899'],
  ['Startup discovery', 'TrustMRR', 'Startup discovery · unverified link', 'https://www.google.com/search?q=TrustMRR', 'trustmrr.com', '#10B981', true],
  ['Startup discovery', 'Microlaunch', 'Startup discovery · unverified link', 'https://www.google.com/search?q=Microlaunch', 'microlaunch.net', '#34D399', true],
  ['Startup discovery', 'Uneed', 'Startup discovery · unverified link', 'https://www.google.com/search?q=Uneed+launch+platform', 'uneed.best', '#6366F1', true],
  ['Startup discovery', 'Arrfounder', 'Startup discovery · unverified link', 'https://www.google.com/search?q=Arrfounder', 'arrfounder.com', '#0EA5E9', true],
  ['Startup discovery', 'IdeaBrowser', 'Startup discovery', 'https://ideabrowser.com/', 'ideabrowser.com', '#34D399'],
  ['Startup discovery', 'Y Combinator Companies', 'Startup discovery', 'https://www.ycombinator.com/companies', 'ycombinator.com', '#F97316'],
  ['Startup discovery', 'Product Hunt', 'Startup discovery', 'https://www.producthunt.com/', 'producthunt.com', '#EA580C'],
  ['Startup discovery', 'Loot Drop', 'Startup discovery · unverified link', 'https://www.google.com/search?q=Loot+Drop+startup+deals', 'loot-drop.io', '#F43F5E', true],
  ['Startup discovery', 'Fix My Itch', 'Startup discovery · unverified link', 'https://www.google.com/search?q=Fix+My+Itch', 'razorpay.com', '#2563EB', true],
  ['Startup discovery', 'Startup search on X', 'Startup discovery', 'https://x.com/search?q=startup%20hiring&f=live', 'x.com', '#94A3B8'],

  // Technology and startup news
  ['Technology and startup news', 'VentureBeat', 'Technology and startup news', 'https://venturebeat.com/', 'venturebeat.com', '#EF4444'],
  ['Technology and startup news', 'TechCrunch Startups', 'Technology and startup news', 'https://techcrunch.com/category/startups/', 'techcrunch.com', '#16A34A'],

  // Development tools
  ['Development tools', 'Cursor', 'Development tools', 'https://cursor.com/', 'cursor.com', '#6366F1'],
  ['Development tools', 'Claude Code', 'Development tools', 'https://claude.com/product/claude-code', 'claude.ai', '#D97706'],
  ['Development tools', 'v0', 'Development tools', 'https://v0.dev/', 'v0.dev', '#94A3B8'],
  ['Development tools', 'GitHub', 'Development tools', 'https://github.com/', 'github.com', '#E2E8F0'],

  // Productivity
  ['Productivity', 'Notion', 'Productivity', 'https://www.notion.so/', 'notion.so', '#E2E8F0'],
  ['Productivity', 'Gmail', 'Productivity', 'https://mail.google.com/', 'mail.google.com', '#EF4444'],
  ['Productivity', 'Google Drive', 'Productivity', 'https://drive.google.com/', 'drive.google.com', '#22C55E'],
  ['Productivity', 'Google Keep', 'Productivity', 'https://keep.google.com/', 'keep.google.com', '#34D399'],
  ['Productivity', 'YouTube', 'Productivity', 'https://www.youtube.com/', 'youtube.com', '#EF4444'],
  ['Productivity', 'Discord', 'Productivity', 'https://discord.com/app', 'discord.com', '#6366F1'],

  // Job discovery
  ['Job discovery', 'LinkedIn', 'Job discovery', 'https://www.linkedin.com/jobs/', 'linkedin.com', '#0284C7'],
  ['Job discovery', 'YC Startup Jobs', 'Job discovery', 'https://www.workatastartup.com/jobs', 'workatastartup.com', '#F97316'],
  ['Job discovery', 'X', 'Job discovery', 'https://x.com/', 'x.com', '#94A3B8'],
  ['AI and interview preparation', 'Hynts', 'Coding & DSA interview preparation dashboard', 'https://hynts.in/preparation/', 'hynts.in', '#34D399'],
];

export const SEED_RESOURCES: SeedResourceRecord[] = RAW_RESOURCES.map((r, idx) => ({
  id: `res_${String(idx + 1).padStart(3, '0')}`,
  category: r[0],
  name: r[1],
  description: r[2],
  url: r[3],
  logoDomain: r[4],
  accentColor: r[5],
  isUnverified: Boolean(r[6]),
  sortOrder: idx + 1,
}));
