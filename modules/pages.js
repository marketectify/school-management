import { col, f } from './dsl.js';
const G = 'CMS & Pages', onOff = { Active: ['Inactive'], Inactive: ['Active'] }, live = { Draft: ['Published'], Published: ['Draft'] };
export const uiGroups = {
  'Base UI': ['Alerts', 'Accordion', 'Avatar', 'Badges', 'Buttons', 'Button Group', 'Breadcrumb', 'Card', 'Carousel', 'Collapse', 'Dropdowns', 'Grid', 'Images', 'Links', 'List Group', 'Modals', 'Offcanvas', 'Pagination', 'Popovers', 'Progress', 'Placeholders', 'Workspace', 'Attendance', 'Spinner', 'Tabs', 'Tooltips', 'Typography'],
  'Dashboard UI': ['Statistics', 'Widgets', 'Lists', 'Activity', 'Analytics', 'Insights', 'Actions', 'Dashboard Cards'],
  'Advanced UI': ['Clipboard', 'Drag & Drop', 'Scrollbar', 'Sweet Alerts', 'Lightbox'],
  Charts: ['Apex Charts', 'Chart C3', 'Chart Js', 'Morris Charts', 'Flot Charts', 'Peity Charts'],
  Icons: ['Fontawesome Icons', 'Feather Icons', 'Ionic Icons', 'Material Icons', 'Pe7 Icons', 'Simpleline Icons', 'Themify Icons', 'Weather Icons', 'Typicon Icons', 'Flag Icons'],
  'Form Elements': ['Basic Inputs', 'Checkbox & Radios', 'Input Groups', 'Grid & Gutters', 'Form Select', 'Input Masks', 'File Uploads'],
  'Form Layouts': ['Horizontal Form', 'Vertical Form', 'Floating Labels'], Forms: ['Form Validation', 'Select2', 'Form Wizard'], Tables: ['Basic Tables', 'Data Table'],
};
export const authPages = ['Login', 'Register', 'Forgot Password', 'Reset Password', 'Email Verification', '2 Step Verification'];
export const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const made = {};
for (const [group, list] of Object.entries(uiGroups)) for (const name of list) made['ui-' + slug(name)] = { title: name, group: 'ui-' + group, custom: 'gallery', props: { demo: name, family: group }, adminOnly: true };
for (const page of authPages) for (const style of ['Cover', 'Illustration', 'Basic']) made['auth-' + slug(page) + '-' + slug(style)] = { title: page + ', ' + style, group: 'auth-', custom: 'signinDesign', props: { page, style }, adminOnly: true };
for (const [name, kind] of [['404 Error', '404'], ['500 Error', '500'], ['Coming Soon', 'soon'], ['Under Maintenance', 'work']]) made['error-' + kind] = { title: name, group: 'error-', custom: 'errorPage', props: { kind }, adminOnly: true };
for (const name of ['Multilevel 1', 'Multilevel 2.1', 'Multilevel 2.2.1', 'Multilevel 2.2.2']) made['help-' + slug(name)] = { title: name, group: 'help-', custom: 'level', adminOnly: true };
export default {
  collections: {
    sitePages: col('Website pages', G, 'name|Page title; slug|Address, such as about-us; body|Content|textarea; menu|Show in the website menu|Yes,No; order|Menu position|number?; status|Status|Draft,Published', { samples: ['About us', 'Facilities', 'Admission policy'], unique: ['schoolId', 'slug'], flow: live, testRecord: { slug: 'test-page' } }),
    blogCategories: col('Blog categories', G, 'name|Category; status|Status|Active,Inactive', { samples: ['News', 'Events', 'Study tips'], flow: onOff }),
    blogTags: col('Blog tags', G, 'name|Tag; status|Status|Active,Inactive', { samples: ['Exams', 'Sports', 'Parents'], flow: onOff }),
    blogPosts: col('Blog posts', G, 'name|Title; categoryId|Category|>blogCategories?; tags|Tags (with commas)|text?; author|Author; date|Date|date; image|Picture|image?; body|Article|textarea; status|Status|Draft,Published', { samples: ['Annual sports day highlights', 'How to prepare for exams', 'New science lab opens'], flow: live }),
    blogComments: col('Blog comments', G, 'name|Name; postId|Post|>blogPosts; body|Comment|textarea; date|Date|date; status|Status|Waiting,Approved,Hidden', { noSample: true, flow: { Waiting: ['Approved', 'Hidden'], Approved: ['Hidden'], Hidden: ['Approved'] } }),
    countries: col('Countries', G, 'name|Country; code|Code; status|Status|Active,Inactive', { samples: ['Pakistan', 'United Arab Emirates', 'United Kingdom'], flow: onOff }),
    states: col('States', G, 'name|State or province; countryId|Country|>countries; status|Status|Active,Inactive', { samples: ['Sindh', 'Punjab', 'Khyber Pakhtunkhwa', 'Balochistan'], flow: onOff }),
    cities: col('Cities', G, 'name|City; stateId|State|>states; status|Status|Active,Inactive', { samples: ['Karachi', 'Lahore', 'Peshawar', 'Quetta'], flow: onOff }),
    testimonials: col('Testimonials', G, 'name|Name; role|Role|Parent,Student,Teacher,Alumni; body|What they said|textarea; date|Date|date; photo|Photo|image?; status|Status|Draft,Published', { noSample: true, flow: live }),
    faqs: col('FAQ', G, 'name|Question; category|Category|Admission,Fees,Academic,Transport,General; body|Answer|textarea; order|Position|number?; status|Status|Draft,Published', { samples: ['How do I apply for admission?', 'What are the school hours?', 'How can I pay fees?'], flow: live }),
  },
  screens: {
    pages: { title: 'Pages', on: 'sitePages', custom: 'website', adminOnly: true },
    blogs: { title: 'All Blogs', on: 'blogPosts', cards: true, icon: 'edit', columns: ['name', 'categoryId', 'author', 'date', 'status'], adminOnly: true },
    'blog-categories': { title: 'Blog Categories', on: 'blogCategories', adminOnly: true }, 'blog-comments': { title: 'Blog Comments', on: 'blogComments', adminOnly: true }, 'blog-tags': { title: 'Blog Tags', on: 'blogTags', adminOnly: true },
    countries: { title: 'Countries', on: 'countries', adminOnly: true }, states: { title: 'States', on: 'states', adminOnly: true }, cities: { title: 'Cities', on: 'cities', adminOnly: true },
    testimonials: { title: 'Testimonials', on: 'testimonials', adminOnly: true, note: 'Add only what real people said, with their permission.' }, faq: { title: 'FAQ', on: 'faqs', adminOnly: true },
    blank: { title: 'Blank Page', custom: 'blank', adminOnly: true }, lock: { title: 'Lock Screen', custom: 'lock' }, documentation: { title: 'Documentation', custom: 'docs' }, changelog: { title: 'Changelog', custom: 'changes' }, ...made,
  },
  settings: { website: { title: 'Website', section: 'app', about: 'A simple public website made from your pages, blog, FAQ and notices.', fields: f('on|Public website|Off,On; welcome|Welcome heading|text?; about|Short introduction|textarea?; admissions|Online admission form|Open,Closed?; contact|Contact form|Open,Closed?'), defaults: { on: 'Off', admissions: 'Open', contact: 'Open' } } },
};
