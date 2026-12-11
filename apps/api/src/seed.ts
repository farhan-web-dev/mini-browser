import 'dotenv/config';
import 'reflect-metadata';
import mongoose from 'mongoose';
import { PersonSchema } from './browser/schemas/person.schema';
import { SiteSchema } from './browser/schemas/site.schema';
import { VisitSchema } from './browser/schemas/visit.schema';
import { pageSearchText, sanitizePageHtml } from './browser/sanitize-page';

const people = ['Avery', 'Morgan', 'Riley', 'Sam'];
const sites = [
  {
    address: 'tidepool.zz', title: 'A Field Guide to Tide Pools', author: 'Avery',
    html: `<h1>A Field Guide to Tide Pools</h1><p>The tide leaves a temporary world behind. In its shallow pools, anemones fold into themselves and small fish wait for the sea to return.</p><p>Start with the <a href="kelpforest.zz">kelp forest notes</a>, then follow the shore to <a href="lighthouse.zz">the old lighthouse</a>.</p><p>There is no map for <a href="moonstairs.zz">the moon stairs</a>, though people keep looking.</p>`,
  },
  {
    address: 'kelpforest.zz', title: 'Among the Kelp', author: 'Avery',
    html: `<h1>Among the Kelp</h1><p>Kelp forests move with the long breath of the water. Their canopies soften the light, making noon look like a late afternoon remembered.</p><p>Field notes from <a href="tidepool.zz">the tide pools</a> mention a green crab. The current carries the same story toward <a href="driftwood.zz">Driftwood Library</a>.</p>`,
  },
  {
    address: 'lighthouse.zz', title: 'The Lighthouse Keeper’s Log', author: 'Morgan',
    html: `<h1>The Lighthouse Keeper’s Log</h1><p>On clear nights the lamp reaches past the point, past the harbor, and out to the dark line where maps stop being useful.</p><p>Boats bring stories from <a href="saltmarsh.zz">the salt marsh</a>. The keeper sends letters to <a href="tidepool.zz">the field guide</a> and keeps one unopened note for <a href="glassbeach.zz">Glass Beach</a>.</p>`,
  },
  {
    address: 'driftwood.zz', title: 'Driftwood Library', author: 'Riley',
    html: `<h1>Driftwood Library</h1><p>Every shelf here was washed ashore. The books smell of rain and cedar, and their catalog is arranged by the weather on the day they arrived.</p><p>Our newest volume describes <a href="glassbeach.zz">a beach of sea glass</a>. Its author says to ask the lighthouse for directions: <a href="lighthouse.zz">the keeper knows the way</a>.</p>`,
  },
  {
    address: 'saltmarsh.zz', title: 'A Walk Through the Salt Marsh', author: 'Morgan',
    html: `<h1>A Walk Through the Salt Marsh</h1><p>At low tide, the marsh smells of clean mud and salt. Egrets cross the channels as carefully as readers turning a thin page.</p><p>The footpath ends near the <a href="lighthouse.zz">lighthouse road</a>. At its beginning, a wooden sign points toward <a href="rainarchive.zz">the Rain Archive</a>.</p>`,
  },
  {
    address: 'glassbeach.zz', title: 'Glass Beach Almanac', author: 'Sam',
    html: `<h1>Glass Beach Almanac</h1><p>Time rounds the broken bottles until they shine like small, patient moons. Collecting is discouraged; looking closely is encouraged.</p><p>For more on the deep green pieces, read <a href="kelpforest.zz">Among the Kelp</a>. A visitor once left a card for <a href="windmap.zz">the wind map</a>.</p>`,
  },
  {
    address: 'rainarchive.zz', title: 'The Rain Archive', author: 'Riley',
    html: `<h1>The Rain Archive</h1><p>We keep a record of every rain: first drops on the tin roof, the short summer storm, and the long rain that made the creek forget its name.</p><p>Some entries were copied from <a href="saltmarsh.zz">the marsh notebook</a>. The oldest page is addressed to <a href="driftwood.zz">the library</a>.</p>`,
  },
  {
    address: 'windmap.zz', title: 'A Map of the Wind', author: 'Sam',
    html: `<h1>A Map of the Wind</h1><p>This map is made from the direction of laundry, gulls, and the flags outside the harbor café. It changes whenever someone tells a better story.</p><p>Follow the north wind to <a href="glassbeach.zz">Glass Beach</a>, or read the weather notes at <a href="rainarchive.zz">the archive</a>. The map marks <a href="bluehour.zz">Blue Hour Station</a> in pencil.</p>`,
  },
  {
    address: 'bluehour.zz', title: 'Blue Hour Station', author: 'Avery',
    html: `<h1>Blue Hour Station</h1><p>The last train arrives at the hour between day and night. Nobody remembers building the platform, but everyone knows someone who waited there.</p><p>Its timetable was copied from <a href="lighthouse.zz">the keeper’s log</a>. At the end of the line, a handwritten note says <a href="moonstairs.zz">take the stairs</a>.</p>`,
  },
  {
    address: 'heronnotebook.zz', title: 'Notes on Herons', author: 'Morgan',
    html: `<h1>Notes on Herons</h1><p>A heron can stay still long enough for the landscape to begin treating it as a stone. Then, without warning, the stone remembers it has wings.</p><p>These observations were made near <a href="saltmarsh.zz">the salt marsh</a> and the pools described in <a href="tidepool.zz">the field guide</a>.</p>`,
  },
];

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/mini_browser');
  const PersonModel = mongoose.model('Person', PersonSchema);
  const SiteModel = mongoose.model('Site', SiteSchema);
  const VisitModel = mongoose.model('Visit', VisitSchema);

  for (const name of people) {
    await PersonModel.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true });
  }
  for (const site of sites) {
    const safeHtml = sanitizePageHtml(site.html);
    const text = pageSearchText(safeHtml);
    await SiteModel.updateOne(
      { address: site.address },
      {
        $set: {
          title: site.title, html: safeHtml, author: site.author,
          searchText: `${site.title} ${text}`,
        },
        $setOnInsert: { address: site.address },
      },
      { upsert: true },
    );
  }

  const baseTime = Date.now() - 60 * 60 * 1000;
  const trails: Array<[string, string[]]> = [
    ['Avery', ['tidepool.zz', 'kelpforest.zz', 'driftwood.zz', 'glassbeach.zz', 'windmap.zz', 'bluehour.zz', 'lighthouse.zz', 'tidepool.zz', 'rainarchive.zz', 'heronnotebook.zz']],
    ['Morgan', ['lighthouse.zz', 'saltmarsh.zz', 'rainarchive.zz', 'driftwood.zz', 'tidepool.zz', 'heronnotebook.zz', 'saltmarsh.zz']],
    ['Riley', ['rainarchive.zz', 'saltmarsh.zz', 'lighthouse.zz', 'bluehour.zz', 'driftwood.zz']],
    ['Sam', ['glassbeach.zz', 'windmap.zz', 'bluehour.zz', 'tidepool.zz']],
  ];
  for (const [trailIndex, [person, addresses]] of trails.entries()) {
    for (let index = 0; index < addresses.length; index += 1) {
      const createdAt = new Date(baseTime + (trailIndex * 10 + index) * 60 * 1000);
      const seedKey = `seed-${person}-${index}`;
      await VisitModel.updateOne(
        { seedKey },
        {
          $setOnInsert: {
            person, address: addresses[index], via: index === 0 ? 'typed' : 'link',
            outcome: 'shown', createdAt, updatedAt: createdAt, seedKey,
          },
        },
        { upsert: true, timestamps: false },
      );
    }
  }

  await mongoose.disconnect();
  console.log(`Seeded ${sites.length} sites and ${people.length} people; sample visits ensured idempotently.`);
}

seed().catch(async (error: unknown) => {
  console.error(error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
