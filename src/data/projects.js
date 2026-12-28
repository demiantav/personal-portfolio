import arcorCover from '../images/projects/arcor/cover.avif';
import arcorRoute from '../images/projects/arcor/route.avif';
import arcorAyuda from '../images/projects/arcor/vertical-ayuda.avif';
import arcorFoto from '../images/projects/arcor/vertical-foto.avif';
import prodeCover from '../images/projects/prode/cover.avif';
import prodeDesktop from '../images/projects/prode/desktop.avif';
import prodeFixture from '../images/projects/prode/fixture.avif';
import prodeLogin from '../images/projects/prode/login.avif';
import portfolioCover from '../images/projects/portfolio/cover.avif';
import portfolioAbout from '../images/projects/portfolio/about.avif';
import portfolioScreens from '../images/projects/portfolio/screens.avif';
import portfolioMobileMenu from '../images/projects/portfolio/mobile-menu.avif';
import portfolioMobileHero from '../images/projects/portfolio/mobile-hero.avif';

// Datos de cada proyecto para el modal.
// · Proyectos con `media` (caso): se renderizan con la vista ampliada de dos
//   columnas (info fija + riel de imágenes scrolleable) usando summary,
//   context, contributions, stack, links y media.
// · Proyectos sin `media`: mantienen el layout simple (description + tags +
//   link). La imagen se toma del botón clickeado, no se guarda acá.
export const projects = [
  {
    id: 'arcor',
    title: 'Ruta Arcor',
    year: '2023',
    role: 'Frontend Developer',
    tags: ['User-Centered Design', 'Operational Flows', 'Development'],
    summary:
      'A mobile-first prototype for merchandisers: store routes, objectives and photo evidence.',
    status: 'Functional prototype built during a previous role. Public demo uses fictional data.',
    stack: ['React 19', 'TypeScript', 'Vite', 'React Router', 'CSS Modules', 'localStorage'],
    links: [
      { label: 'Live demo', href: 'https://demiantav.github.io/proyecto-arcor/' },
    ],
    media: [
      {
        src: arcorCover,
        width: 1920,
        height: 1440,
        alt: 'Ruta Arcor sign-in screen on a phone, over a rippled blue background.',
        span: 'full',
      },
      {
        src: arcorRoute,
        width: 1920,
        height: 1440,
        alt: 'Three phones showing the store route, a store with all objectives approved, and an objective with approved evidence.',
        span: 'full',
      },
      {
        src: arcorFoto,
        width: 1080,
        height: 1920,
        alt: 'Phone showing the Star Photo screen with an approved display photo.',
        span: 'half',
      },
      {
        src: arcorAyuda,
        width: 1080,
        height: 1920,
        alt: 'Phone showing the Help screen with a connection check and frequently asked questions.',
        span: 'half',
      },
    ],
  },
  {
    id: 'prode',
    title: 'Prode Copa América',
    year: '2024',
    role: 'Frontend Developer & UI Designer',
    tags: ['Game UI', 'Motion Design', 'Web Development'],
    summary:
      'A Copa América prediction game: pick scores, simulate matchdays and follow how the leaderboard moves.',
    status:
      'Internal company project built for a Copa América prediction pool among colleagues. Public demo uses fictional data.',
    stack: [
      'React 19',
      'TypeScript',
      'Vite',
      'React Router',
      'CSS Modules',
      'localStorage',
      'Vitest',
      'Playwright',
    ],
    links: [
      { label: 'Live demo', href: 'https://demiantav.github.io/prode-copa-america/' },
    ],
    media: [
      {
        src: prodeCover,
        width: 1800,
        height: 1350,
        alt: 'Person in a blue blazer holding a phone with the Prode ranking screen.',
        span: 'full',
      },
      {
        src: prodeDesktop,
        width: 1920,
        height: 1080,
        alt: 'Desktop browser window showing the Prode Results screen with group-stage matches, predictions and points.',
        span: 'full',
      },
      {
        src: prodeFixture,
        width: 1080,
        height: 1350,
        alt: 'Phone showing the Prode fixture with score predictions.',
        span: 'half',
      },
      {
        src: prodeLogin,
        width: 1080,
        height: 1350,
        alt: 'Close-up of a phone showing the Prode sign-in screen.',
        span: 'half',
      },
    ],
  },
  {
    id: 'portfolio',
    title: 'Personal Portfolio',
    year: '2026',
    role: 'Design, Motion & Frontend',
    tags: ['Visual Identity', 'Interaction Design', 'UI Development'],
    summary:
      'The site you are reading: coral editorial layout, custom WebGL smoke and scroll-driven motion built in vanilla JS.',
    status:
      'Personal project — this site, designed and built from scratch.',
    stack: ['Vanilla JS', 'GSAP', 'Lenis', 'WebGL', 'View Transitions', 'Vite'],
    links: [
      { label: 'Live site', href: 'https://www.demiantavolaro.com/' },
    ],
    media: [
      {
        src: portfolioCover,
        width: 1920,
        height: 1080,
        alt: 'Laptop showing the portfolio hero with the Creative Developer title over a dark smoke background.',
        span: 'full',
      },
      {
        src: portfolioAbout,
        width: 1920,
        height: 1080,
        alt: 'Two browser windows showing the coral About section with black-and-white architecture photos and the intro text.',
        span: 'full',
      },
      {
        src: portfolioScreens,
        width: 1920,
        height: 1080,
        alt: 'Three dark screens showing the process title, the eye motif with a phone, and the contact section.',
        span: 'full',
      },
      {
        src: portfolioMobileMenu,
        width: 1080,
        height: 1350,
        alt: 'Phone showing the coral mobile menu with About me, Projects, Skills and Contact.',
        span: 'half',
      },
      {
        src: portfolioMobileHero,
        width: 1080,
        height: 1350,
        alt: 'Two phones showing the dark hero with the red eyes motif and the Creative Developer title.',
        span: 'half',
      },
    ],
  },
];
