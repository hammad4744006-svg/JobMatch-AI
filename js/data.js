/* =========================================================
   JobMatch AI — data.js
   Sample jobs, job categories and the skill dictionary.
   ========================================================= */
window.JM = window.JM || {};

JM.CATS = ['Mobile', 'Web', 'Backend', 'AI & Data', 'Design', 'QA', 'DevOps', 'Marketing', 'Finance', 'Support'];

/* Demo jobs built into the app (marked "sample" in the UI) */
JM.SAMPLE = [
  { id: 's1', cat: 'Mobile', title: 'Junior Flutter Developer', company: 'Tekbridge Solutions', city: 'Lahore', type: 'Full-time', exp: 0, salary: 'PKR 90k – 130k', skills: ['Flutter', 'Dart', 'Firebase', 'REST APIs', 'Git'], desc: 'Build and maintain cross-platform mobile apps for retail clients. You will work with senior developers on new features, fix bugs and publish apps to the Play Store and App Store.' },
  { id: 's2', cat: 'Backend', title: 'Python Developer (Django)', company: 'Cloudnest', city: 'Islamabad', type: 'Full-time', exp: 1, salary: 'PKR 150k – 220k', skills: ['Python', 'Django', 'PostgreSQL', 'REST APIs', 'Docker', 'Git'], desc: 'Develop backend services and APIs for a growing SaaS product. Write clean, tested code and take part in code reviews.' },
  { id: 's3', cat: 'AI & Data', title: 'Machine Learning Intern', company: 'DataMinds Lab', city: 'Karachi', type: 'Internship', exp: 0, salary: 'PKR 40k stipend', skills: ['Python', 'Machine Learning', 'Pandas', 'NumPy', 'Scikit-learn', 'SQL'], desc: 'Help build recommendation and NLP models with the data science team. Clean datasets, train models and present results.' },
  { id: 's4', cat: 'Web', title: 'Frontend Developer (React)', company: 'PixelForge', city: 'Lahore', type: 'Full-time', exp: 2, salary: 'PKR 180k – 250k', skills: ['React', 'JavaScript', 'TypeScript', 'HTML', 'CSS', 'Git'], desc: 'Build fast, responsive web dashboards for fintech customers, working closely with designers and backend engineers.' },
  { id: 's5', cat: 'AI & Data', title: 'Data Analyst', company: 'Retailytics', city: 'Karachi', type: 'Full-time', exp: 1, salary: 'PKR 120k – 170k', skills: ['SQL', 'Excel', 'Power BI', 'Python', 'Data Analysis', 'Statistics'], desc: 'Turn sales data into weekly reports and insights for the business team. Build Power BI dashboards.' },
  { id: 's6', cat: 'Web', title: 'MERN Stack Developer', company: 'Codexa', city: 'Remote', type: 'Remote', exp: 2, salary: 'USD 900 – 1,400', skills: ['MongoDB', 'Express', 'React', 'Node.js', 'JavaScript', 'REST APIs'], desc: 'Full-stack work on a marketplace platform for international clients. Own features end to end.' },
  { id: 's7', cat: 'Mobile', title: 'Android Developer (Kotlin)', company: 'Mobilink Apps', city: 'Islamabad', type: 'Full-time', exp: 1, salary: 'PKR 140k – 200k', skills: ['Kotlin', 'Android', 'Java', 'Firebase', 'REST APIs'], desc: 'Develop native Android features for a consumer app with millions of users.' },
  { id: 's8', cat: 'Design', title: 'UI/UX Designer', company: 'Studio Nine', city: 'Lahore', type: 'Full-time', exp: 1, salary: 'PKR 100k – 160k', skills: ['Figma', 'UI Design', 'UX Research', 'Prototyping', 'Adobe XD'], desc: 'Design mobile and web interfaces, from user research and wireframes to polished final screens.' },
  { id: 's9', cat: 'QA', title: 'SQA Engineer', company: 'QualityFirst', city: 'Faisalabad', type: 'Full-time', exp: 0, salary: 'PKR 70k – 100k', skills: ['Manual Testing', 'Selenium', 'Test Cases', 'JIRA', 'SQL'], desc: 'Test web and mobile apps, write test cases and automate regression tests with Selenium.' },
  { id: 's10', cat: 'DevOps', title: 'DevOps Engineer', company: 'Cloudnest', city: 'Islamabad', type: 'Full-time', exp: 3, salary: 'PKR 300k – 400k', skills: ['AWS', 'Docker', 'Kubernetes', 'Linux', 'CI/CD', 'Terraform'], desc: 'Own cloud infrastructure, deployment pipelines and monitoring for production systems.' },
  { id: 's11', cat: 'Marketing', title: 'Digital Marketing Executive', company: 'BrandWave', city: 'Karachi', type: 'Full-time', exp: 1, salary: 'PKR 80k – 120k', skills: ['SEO', 'Social Media Marketing', 'Google Ads', 'Content Writing', 'Analytics'], desc: 'Plan and run campaigns across Google and social media, and report on results.' },
  { id: 's12', cat: 'Finance', title: 'Accountant', company: 'Hamdard Traders', city: 'Multan', type: 'Full-time', exp: 2, salary: 'PKR 70k – 95k', skills: ['Accounting', 'QuickBooks', 'Excel', 'Taxation', 'Financial Reporting'], desc: 'Manage ledgers, payroll and monthly financial reports for a trading company.' },
  { id: 's13', cat: 'AI & Data', title: 'AI / NLP Engineer', company: 'DataMinds Lab', city: 'Lahore', type: 'Full-time', exp: 2, salary: 'PKR 250k – 350k', skills: ['Python', 'NLP', 'Deep Learning', 'PyTorch', 'LLMs', 'Machine Learning'], desc: 'Build language-model features such as CV parsing, semantic search and chatbots.' },
  { id: 's14', cat: 'Support', title: 'Customer Support Representative', company: 'ConnectPlus', city: 'Rawalpindi', type: 'Part-time', exp: 0, salary: 'PKR 45k – 60k', skills: ['Communication', 'English', 'CRM', 'Problem Solving'], desc: 'Help customers by phone, chat and email, and log issues in the CRM.' },
  { id: 's15', cat: 'Backend', title: 'Laravel Developer', company: 'WebCraft PK', city: 'Lahore', type: 'Full-time', exp: 1, salary: 'PKR 110k – 160k', skills: ['PHP', 'Laravel', 'SQL', 'REST APIs', 'Git', 'HTML'], desc: 'Build and maintain business web applications and APIs with Laravel.' },
  { id: 's16', cat: 'Mobile', title: 'React Native Developer', company: 'Appverse', city: 'Remote', type: 'Remote', exp: 1, salary: 'USD 700 – 1,100', skills: ['React Native', 'JavaScript', 'TypeScript', 'Firebase', 'REST APIs'], desc: 'Ship features for iOS and Android apps used by startups in the Gulf region.' }
].map(function (j, i) { j.sample = true; j.posted = Date.now() - (i + 1) * 36e5 * 7; return j; });

/* Skill dictionary used by the offline matcher: skill -> regex aliases */
JM.SKILLS = {
  'Python': ['python'], 'Java': ['java'], 'JavaScript': ['javascript', 'js', 'es6'], 'TypeScript': ['typescript', 'ts'],
  'C++': ['c\\+\\+', 'cpp'], 'C#': ['c#', '\\.net', 'dotnet', 'asp\\.net'], 'PHP': ['php'], 'Laravel': ['laravel'],
  'Kotlin': ['kotlin'], 'Swift': ['swift', 'ios'], 'Dart': ['dart'], 'Flutter': ['flutter'],
  'React': ['react', 'reactjs', 'react\\.js'], 'React Native': ['react native', 'react-native'], 'Angular': ['angular'],
  'Vue': ['vue', 'vuejs', 'vue\\.js'], 'Node.js': ['node', 'nodejs', 'node\\.js'], 'Express': ['express', 'expressjs'],
  'Django': ['django'], 'Flask': ['flask'], 'FastAPI': ['fastapi'], 'HTML': ['html', 'html5'], 'CSS': ['css', 'css3', 'tailwind', 'bootstrap', 'sass'],
  'SQL': ['sql', 'mysql', 'sql server'], 'PostgreSQL': ['postgres', 'postgresql'], 'MongoDB': ['mongodb', 'mongo'],
  'Firebase': ['firebase'], 'REST APIs': ['rest', 'restful', 'api', 'apis'], 'Git': ['git', 'github', 'gitlab'],
  'Docker': ['docker'], 'Kubernetes': ['kubernetes', 'k8s'], 'AWS': ['aws', 'amazon web services', 'azure', 'gcp'],
  'Linux': ['linux', 'ubuntu', 'bash'], 'CI/CD': ['ci/cd', 'cicd', 'jenkins', 'github actions'], 'Terraform': ['terraform'],
  'Android': ['android'], 'Machine Learning': ['machine learning', 'ml'], 'Deep Learning': ['deep learning', 'neural networks?', 'cnn', 'rnn'],
  'NLP': ['nlp', 'natural language processing'], 'LLMs': ['llms?', 'gpt', 'large language models?', 'langchain'],
  'PyTorch': ['pytorch'], 'TensorFlow': ['tensorflow', 'keras'], 'Pandas': ['pandas'], 'NumPy': ['numpy'],
  'Scikit-learn': ['scikit-learn', 'scikit', 'sklearn'], 'Data Analysis': ['data analysis', 'data analytics'],
  'Statistics': ['statistics', 'statistical'], 'Excel': ['excel', 'ms office', 'spreadsheets?'], 'Power BI': ['power bi', 'powerbi', 'tableau'],
  'Figma': ['figma'], 'Adobe XD': ['adobe xd'], 'UI Design': ['ui design', 'ui', 'user interface'], 'UX Research': ['ux', 'user research', 'usability'],
  'Prototyping': ['prototyp\\w*', 'wireframe\\w*'], 'Manual Testing': ['manual testing', 'software testing', 'qa'], 'Selenium': ['selenium'],
  'Test Cases': ['test cases', 'test plans?'], 'JIRA': ['jira', 'agile', 'scrum', 'trello'], 'SEO': ['seo'],
  'Social Media Marketing': ['social media'], 'Google Ads': ['google ads', 'ppc', 'adwords', 'facebook ads'],
  'Content Writing': ['content writing', 'copywriting', 'blogs?'], 'Analytics': ['google analytics'],
  'Accounting': ['accounting', 'accounts', 'bookkeeping'], 'QuickBooks': ['quickbooks', 'peachtree'], 'Taxation': ['tax', 'taxation'],
  'Financial Reporting': ['financial report\\w*', 'financial statements'], 'Communication': ['communication'], 'English': ['english'],
  'CRM': ['crm', 'salesforce', 'hubspot'], 'Problem Solving': ['problem solving', 'problem-solving'], 'Teamwork': ['team ?work', 'team player']
};
