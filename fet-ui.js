/* Interface wording shared by the pages: digits, "3 of 77", and the start screen of Part 2 and Part 3
   in the visitor's language. Loaded after fet-common.js and before the page's own script.
   No questionnaire items, scales or answers are in here. */
const FET_UI = {
  en:{ of:'of', complete:'Complete', langs:'Select languages', begin:'Begin', change:'Change language', saved:'You have unfinished answers',
       at:(n,t)=>`Question ${n} of ${t}`, cont:'Continue', fresh:'Or start again from question 1',
       time:'For research purposes, the time required to complete this questionnaire is recorded.', stq:'Structure of Temperament Questionnaire', sep:'Specialized Extended Phenotype STQ' },
  fa:{ of:'از', complete:'تکمیل شد', langs:'انتخاب زبان‌ها', begin:'شروع', change:'تغییر زبان', saved:'پاسخ‌های نیمه‌تمام دارید',
       at:(n,t)=>`پرسش ${n} از ${t}`, cont:'ادامه', fresh:'یا شروع دوباره از پرسش ۱',
       time:'برای اهداف پژوهشی، زمان لازم برای تکمیل این پرسشنامه ثبت می‌شود.', stq:'پرسشنامه‌ی ساختار خلق‌وخو', sep:'محیطی که پیرامون خود می‌سازید' },
  ar:{ of:'من', complete:'مكتمل', langs:'اختر اللغات', begin:'ابدأ', change:'تغيير اللغة', saved:'لديك إجابات غير مكتملة',
       at:(n,t)=>`السؤال ${n} من ${t}`, cont:'متابعة', fresh:'أو ابدأ من جديد من السؤال ١',
       time:'لأغراض البحث العلمي، يتم تسجيل الوقت اللازم لإكمال هذا الاستبيان.', stq:'استبيان بنية المزاج', sep:'البيئة التي تبنيها حولك' },
  ru:{ of:'из', complete:'Завершено', langs:'Выберите языки', begin:'Начать', change:'Сменить язык', saved:'У вас есть незаконченные ответы',
       at:(n,t)=>`Вопрос ${n} из ${t}`, cont:'Продолжить', fresh:'Или начать заново с вопроса 1',
       time:'В исследовательских целях фиксируется время, необходимое для заполнения анкеты.', stq:'Опросник структуры темперамента', sep:'Среда, которую вы создаёте вокруг себя' }
};
const fetUI = l => FET_UI[l] || FET_UI.en;
function fetNum(l, n){
  const d = l === 'fa' ? '۰۱۲۳۴۵۶۷۸۹' : l === 'ar' ? '٠١٢٣٤٥٦٧٨٩' : null;
  return d ? String(n).replace(/\d/g, x => d[x]) : String(n);
}
const fetCount = (l, n, total) => fetNum(l, n) + ' ' + fetUI(l).of + ' ' + fetNum(l, total);

// Start screen of a questionnaire. When the language is already known it is used, and choosing another is one press away.
// part: 'stq' | 'sep'; saved: { lang, at } of unfinished answers, if any. Call last on the page.
function fetStartScreen(part, total, saved){
  const modal = document.querySelector('.lang-modal'), sel = document.getElementById('langSelect');
  if(!modal || !sel) return;
  const ok = l => FET_UI[l] ? l : '';
  const known = (saved && ok(saved.lang)) || ok(new URLSearchParams(location.search).get('lang')) || ok((fetReadJSON('fet_active_session') || {}).lang);
  const change = document.createElement('button');
  change.type = 'button'; change.className = 'start-change';
  modal.querySelector('.lang-confirm').after(change);
  function paint(l){
    const t = fetUI(l);
    document.documentElement.lang = l; document.documentElement.dir = (l === 'fa' || l === 'ar') ? 'rtl' : 'ltr';
    modal.querySelector('.lang-subtitle').textContent = t[part];
    modal.querySelector('.lang-confirm').textContent = t.begin;
    modal.querySelector('[id^=time-warning]').textContent = t.time;
    change.textContent = t.change;
    fetExit.setLang(l);
    if(saved && modal.querySelector('.resume-block')){
      modal.querySelector('.resume-badge').textContent = t.saved;
      modal.querySelector('.resume-progress').textContent = t.at(fetNum(l, saved.at), fetNum(l, total));
      modal.querySelector('.resume-btn').textContent = t.cont;
      modal.querySelector('.resume-divider').textContent = t.fresh;
    }
  }
  const show = on => { sel.hidden = !on; change.hidden = on; };
  if(known) sel.value = known;
  paint(known || 'en'); show(!known);
  sel.setAttribute('aria-label', 'Language');
  sel.addEventListener('change', () => paint(sel.value));
  change.addEventListener('click', () => { show(true); sel.focus(); });
}
