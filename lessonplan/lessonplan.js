'use strict';

const $ = id => document.getElementById(id);
const course = $('course');
const unit = $('unit');
const lesson = $('lesson');
const teacher = $('teacher');
const date = $('date');
const status = $('status');
const original = $('original');
const content = $('plan-content');
const options = $('section-options');
const answersRight = $('answers-right');
const catalog = NEXUS_LESSON_CATALOG.PUBLIC_CATALOG;
const courseFiles = { 'Algebra 1': 'a1', 'Algebra 2': 'a2', Geometry: 'geo' };
const teacherNameKey = 'nexus-print-teacher-name';
const answerLayoutKey = 'nexus-lessonplan-answers-right';
const originalPdf = {
  'Algebra 1|1|1': 'https://cms-assets.illustrativemathematics.org/9609tts60uh71b10mcr97tc50xw5',
  'Algebra 1|1|2': 'https://cms-assets.illustrativemathematics.org/0w41ze8qxmxpbjb9m11r6b6p92cq'
};
const probability = catalog.Geometry.find(entry => Number(entry.number) === 8);
const unitsFor = name => name === 'Algebra 2' && probability
  ? [...catalog[name], { ...probability, number: 9, title: 'Conditional Probability' }]
  : catalog[name];
const unitCache = new Map();
const headingSelector = 'h2,h3,h4,h5,h6,summary';
let choices = [];
let groups = [];
let answerLayouts = [];
let requestId = 0;

function el(tag, text, className) {
  const result = document.createElement(tag);
  if (text) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function populateUnits() {
  unit.replaceChildren(...unitsFor(course.value).map(entry => new Option(
    `${entry.number}. ${entry.title}`, entry.number
  )));
}

function selectedUnit() {
  return unitsFor(course.value).find(entry => String(entry.number) === unit.value);
}

function populateLessons() {
  lesson.replaceChildren(...selectedUnit().lessons.map(entry => new Option(
    `${entry.number}. ${entry.title}`, entry.number
  )));
}

function updateMetadata() {
  const when = date.value ? new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(date.value + 'T00:00:00Z')) : '';
  const line = $('plan-meta');
  line.textContent = [teacher.value.trim(), when].filter(Boolean).join(' · ');
  line.hidden = !line.textContent;
}

function syncSelection() {
  for (const entry of choices) {
    entry.input.disabled = entry.parents.some(parent => !parent.checked);
    entry.target.hidden = !entry.input.checked || entry.input.disabled;
  }
  for (const group of groups) group.node.hidden = group.roots.every(root => root.hidden);
  for (const { layout, answers, items } of answerLayouts) {
    answers.hidden = items.every(({ target }) => target.hidden);
    layout.classList.toggle('has-answers', !answers.hidden);
  }
  const empty = groups.every(group => group.node.hidden);
  $('print').disabled = empty;
  $('word').disabled = empty;
}

function checkbox(label, target, parent, parents = []) {
  const row = el('label', '', 'option');
  const input = el('input');
  input.type = 'checkbox';
  input.checked = true;
  row.append(input, document.createTextNode(label));
  parent.append(row);
  choices.push({ label, input, target, parents });
  return input;
}

function sectionBody(node, heading) {
  if (node !== heading || heading.matches('summary') || !heading.nextElementSibling) return node;
  const level = Number(heading.tagName[1]);
  const wrapper = el('div');
  heading.before(wrapper);
  for (let sibling = heading; sibling;) {
    const next = sibling.nextSibling;
    if (sibling !== heading && sibling.nodeType === Node.ELEMENT_NODE) {
      const nextHeading = sibling.matches(headingSelector) ? sibling : sibling.querySelector(headingSelector);
      if (nextHeading && (nextHeading.matches('summary') || Number(nextHeading.tagName[1]) <= level)) break;
    }
    wrapper.append(sibling);
    sibling = next;
  }
  return wrapper;
}

function addSubsections(body, menu, sectionParents) {
  const headings = [...body.querySelectorAll(headingSelector)];
  const primary = headings[0];
  const containers = new Map();
  for (const heading of headings) {
    const label = heading.textContent.trim();
    if (heading === primary || !label || heading.matches('.im-c-card__heading')) continue;
    // Use the element headed by this heading, up to the next sibling subsection.
    let target = heading;
    while (target.parentElement !== body &&
      target.parentElement.querySelector(headingSelector) === heading) {
      target = target.parentElement;
    }
    target = sectionBody(target, heading);
    if (target.matches('li') || containers.has(target)) continue;
    const enclosing = [...containers].reverse().find(([node]) => node.contains(target))?.[1];
    const parents = enclosing ? [...enclosing.parents, enclosing.input] : sectionParents;
    const list = enclosing?.children || menu;
    const input = checkbox(label, target, list, parents);
    const children = el('div', '', 'sub-options');
    list.append(children);
    containers.set(target, { input, parents, children });
  }
  for (const list of menu.querySelectorAll('.sub-options')) if (!list.children.length) list.remove();
}

function trackAnswers(block, entries) {
  const candidates = entries.filter(({ label }) => /^(teacher answers|student response|solutions?|practice problem solutions)$/i.test(label));
  const items = candidates.filter(({ target }) => !candidates.some(other =>
    other.target !== target && other.target.contains(target)
  )).map(({ target }) => {
    const marker = document.createComment('Original answer position');
    target.before(marker);
    return { target, marker };
  });
  if (!items.length) return;
  const layout = el('div', '', 'answer-layout');
  const prompt = el('div', '', 'answer-prompt');
  const answers = el('div', '', 'answer-column');
  layout.append(prompt, answers);
  answerLayouts.push({ block, layout, prompt, answers, items });
}

function applyAnswerLayout() {
  for (const { block, layout, prompt, answers, items } of answerLayouts) {
    if (answersRight.checked && !layout.parentNode) {
      prompt.append(...block.childNodes);
      block.append(layout);
      for (const { target } of items) answers.append(target);
    } else if (!answersRight.checked && layout.parentNode) {
      for (const { target, marker } of items) marker.after(target);
      layout.replaceWith(...prompt.childNodes);
    }
  }
  syncSelection();
}

function renderPlan(plan) {
  choices = [];
  groups = [];
  answerLayouts = [];
  content.replaceChildren();
  options.replaceChildren();
  for (const [label, sections] of plan.groups) {
    const node = el('section', '', 'plan-group');
    const field = el('fieldset', '', 'option-group');
    const roots = [];
    node.append(el('h2', label));
    const legend = el('legend');
    field.append(legend);
    const groupInput = checkbox(label, node, legend);
    for (const [title, markup] of sections) {
      const block = el('section', '', 'plan-block');
      const template = el('template');
      template.innerHTML = markup;
      block.append(template.content);
      const input = checkbox(title, block, field, [groupInput]);
      const nested = el('div', '', 'sub-options');
      const subsectionStart = choices.length;
      addSubsections(block, nested, [groupInput, input]);
      trackAnswers(block, choices.slice(subsectionStart));
      if (nested.children.length) field.append(nested);
      roots.push(block);
      node.append(block);
    }
    groups.push({ node, roots });
    content.append(node);
    options.append(field);
  }
  $('sections').hidden = !groups.length;
  $('preview').hidden = !groups.length;
  applyAnswerLayout();
}

async function loadUnit(file) {
  if (!unitCache.has(file)) {
    unitCache.set(file, (async () => {
      const response = await fetch(`plans/${file}.json.gz?v=1`);
      if (!response.ok) throw new Error('Lesson file unavailable');
      const zipped = (await response.blob()).stream();
      return new Response(zipped.pipeThrough(new DecompressionStream('gzip'))).json();
    })().catch(error => {
      unitCache.delete(file);
      throw error;
    }));
  }
  return unitCache.get(file);
}

async function loadLesson() {
  const thisRequest = ++requestId;
  const key = [course.value, unit.value, lesson.value].join('|');
  const file = course.value === 'Algebra 2' && unit.value === '9'
    ? 'geo-8' : `${courseFiles[course.value]}-${unit.value}`;
  const number = lesson.value;
  const current = selectedUnit().lessons.find(entry => String(entry.number) === number);
  const teacherPage = new URL(current.url);
  teacherPage.pathname = teacherPage.pathname.replace(/\/$/, '') + '/preparation';
  teacherPage.searchParams.set('a', 'teacher');
  original.href = originalPdf[key] || teacherPage.href;
  const url = new URL(location.href);
  url.searchParams.set('course', course.value);
  url.searchParams.set('unit', unit.value);
  url.searchParams.set('lesson', number);
  history.replaceState(null, '', url);
  $('plan-course').textContent = `${course.value} · Unit ${unit.value} · Lesson ${number}`;
  $('plan-title').textContent = current.title;
  renderPlan({ groups: [] });
  status.textContent = 'Loading lesson sections…';

  try {
    const plan = (await loadUnit(file))[number];
    if (thisRequest !== requestId) return;
    if (!plan?.groups.length) throw new Error('Lesson sections unavailable');
    renderPlan(plan);
    status.textContent = plan.gaps.length
      ? 'Some publisher sections require sign-in or are unavailable here. Open the original lesson plan to view them.'
      : 'All sections are selected. Clear any section you want to omit.';
  } catch {
    if (thisRequest === requestId) {
      status.textContent = 'The selectable lesson could not load. Open the original lesson plan or reload this page.';
    }
  }
}

function downloadWord() {
  const plan = $('preview').cloneNode(true);
  plan.querySelectorAll('[hidden]').forEach(node => node.remove());
  for (const layout of plan.querySelectorAll('.answer-layout')) {
    const prompt = layout.querySelector('.answer-prompt');
    const answers = layout.querySelector('.answer-column');
    if (!answers) {
      layout.replaceWith(...prompt.childNodes);
      continue;
    }
    const table = el('table');
    table.style.width = '100%';
    const row = table.insertRow();
    for (const [column, width] of [[prompt, '60%'], [answers, '40%']]) {
      const cell = row.insertCell();
      cell.style.width = width;
      cell.style.verticalAlign = 'top';
      cell.append(...column.childNodes);
    }
    layout.replaceWith(table);
  }
  plan.querySelectorAll('details').forEach(details => {
    const summary = details.querySelector(':scope > summary');
    if (summary) summary.replaceWith(el('h4', summary.textContent));
    details.replaceWith(...details.childNodes);
  });
  const title = $('plan-title').textContent;
  // Use a document with a simple style sheet so Word imports the visible plan in order.
  const doc = document.implementation.createHTMLDocument(title);
  const style = doc.createElement('style');
  style.textContent = 'body{font:11pt Calibri,Arial;color:#172747}h2{color:#4a347c}table{border-collapse:collapse}td,th{border:1px solid #a9afba;padding:4px}img{max-width:100%}footer{font-size:9pt}';
  doc.head.append(style);
  doc.body.append(plan);
  const blob = lessonPlanWordPackage('<!doctype html>' + doc.documentElement.outerHTML);
  const url = URL.createObjectURL(blob);
  const link = el('a');
  link.href = url;
  link.download = (title.replace(/[<>:"/\\|?*]/g, '').trim() || 'Lesson Plan') + '.docx';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const selection = new URLSearchParams(location.search);
course.replaceChildren(...Object.keys(catalog).map(name => new Option(name)));
if (Object.hasOwn(catalog, selection.get('course'))) course.value = selection.get('course');
populateUnits();
if ([...unit.options].some(option => option.value === selection.get('unit'))) unit.value = selection.get('unit');
populateLessons();
if ([...lesson.options].some(option => option.value === selection.get('lesson'))) lesson.value = selection.get('lesson');
date.value = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York', dateStyle: 'short' }).format(new Date());
try { teacher.value = localStorage.getItem(teacherNameKey) || ''; } catch {}
try { answersRight.checked = localStorage.getItem(answerLayoutKey) === 'true'; } catch {}
updateMetadata();
teacher.addEventListener('input', () => {
  try { localStorage.setItem(teacherNameKey, teacher.value); } catch {}
  updateMetadata();
});
date.addEventListener('input', updateMetadata);
answersRight.addEventListener('change', () => {
  try { localStorage.setItem(answerLayoutKey, String(answersRight.checked)); } catch {}
  applyAnswerLayout();
});
course.addEventListener('change', () => { populateUnits(); populateLessons(); loadLesson(); });
unit.addEventListener('change', () => { populateLessons(); loadLesson(); });
lesson.addEventListener('change', loadLesson);
options.addEventListener('change', syncSelection);
$('select-all').addEventListener('click', () => {
  choices.forEach(({ input }) => { input.checked = true; });
  syncSelection();
});
$('print').addEventListener('click', () => window.print());
$('word').addEventListener('click', downloadWord);
loadLesson();
