/* =========================================================
   JobMatch AI — cv-reader.js
   Reads text out of PDF, Word (.docx) and plain-text CVs.
   Uses pdf.js and mammoth.js (loaded in index.html).
   ========================================================= */
window.JM = window.JM || {};

JM.readCV = async function (file) {
  var ext = file.name.split('.').pop().toLowerCase();
  var text = '';
  if (ext === 'pdf') {
    if (!window.pdfjsLib) throw new Error('PDF reader did not load. Check your internet connection.');
    var pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    for (var i = 1; i <= pdf.numPages; i++) {
      var content = await (await pdf.getPage(i)).getTextContent();
      text += content.items.map(function (x) { return x.str + (x.hasEOL ? '\n' : ' '); }).join('') + '\n';
    }
  } else if (ext === 'docx') {
    if (!window.mammoth) throw new Error('Word reader did not load. Check your internet connection.');
    text = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  } else if (['txt', 'md', 'text'].indexOf(ext) >= 0) {
    text = await file.text();
  } else {
    throw new Error('Please upload a PDF, Word (.docx) or text file.');
  }
  text = text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length < 40) throw new Error('No text found in this file. If it is a scanned PDF, paste the text instead.');
  return text;
};

JM.SAMPLE_CV = [
  'Ayesha Khan',
  'Lahore, Pakistan | ayesha.khan@example.com | +92 300 1234567 | github.com/ayeshak',
  '',
  'OBJECTIVE',
  'Final-year Computer Science student looking for a role in mobile or AI development.',
  '',
  'EDUCATION',
  'BS Computer Science, University of the Punjab, 2022 – 2026, CGPA 3.4',
  '',
  'SKILLS',
  'Python, Flutter, Dart, Firebase, SQL, Git, REST APIs, Machine Learning, Pandas, NumPy, HTML, CSS, Communication, Teamwork',
  '',
  'EXPERIENCE',
  'Flutter Developer Intern, Appverse (6 months) – built 2 apps with Firebase auth and REST APIs.',
  '',
  'PROJECTS',
  'AI Job Recommendation System (Final Year Project) – Python, NLP, Flask.',
  'Expense Tracker App – Flutter, Firebase.',
  '',
  'CERTIFICATIONS',
  'Google Data Analytics (Coursera)',
  '',
  'LANGUAGES',
  'English, Urdu'
].join('\n');
