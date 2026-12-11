import { existsSync } from 'node:fs';
import { parse } from 'yaml';
import categoryList from '../../../data/categories.yml?raw';
import websiteList from '../../../data/websites.yml?raw';
import { shotSizes, site, tagSlug } from '#lib/site.ts';
import type { App, Category, Screenshot, Website } from '#lib/types.ts';
import { stats } from './github.ts';

type Shot = { alt: string; path?: string };

type Entry = Pick<
  App,
  'title' | 'category' | 'tagline' | 'about' | 'features' | 'tags' | 'order' | 'site' | 'install'
> & {
  featured?: boolean;
  screenshots?: Shot[];
};

const files = import.meta.glob<string>('/data/apps/*.yml', {
  query: '?raw',
  import: 'default',
  eager: true
});

export const categories: Category[] = parse(categoryList);

export const websites: Website[] = parse(websiteList);

const onDisk = (path: string) => existsSync(`static${path}-${shotSizes.large}.webp`);

function screenshots(name: string, home?: string, shots: Shot[] = []): Screenshot[] {
  return shots.flatMap(({ alt, path = '/' }, i) => {
    const [light, dark] = ['light', 'dark'].map(
      (theme) => `/screenshots/${name}/${i + 1}-${theme}`
    );
    const url = home && new URL(path, home).href;
    // one look only means the light copy does for both
    return onDisk(light) ? [{ alt, light, dark: onDisk(dark) ? dark : light, url }] : [];
  });
}

async function load(file: string, source: string): Promise<App> {
  const name = file.match(/([^/]+)\.yml$/)![1];
  const entry: Entry = parse(source);
  return {
    ...entry,
    ...(await stats(name)),
    name,
    featured: entry.featured ?? false,
    repo: `${site.github}/${name}`,
    logo: `/logos/${name}.svg`,
    screenshots: screenshots(name, entry.site, entry.screenshots)
  };
}

let everything: Promise<App[]> | undefined;

const byStars = (a: App, b: App) => b.stars - a.stars || a.title.localeCompare(b.title);

/** Every app, most starred first */
export function apps() {
  everything ??= Promise.all(
    Object.entries(files).map(([file, source]) => load(file, source))
  ).then((list) => list.sort(byStars));
  return everything;
}

/** A category's apps, in the order it lists them, then the rest most starred first */
export function shelf({ slug, apps: order = [] }: Category, all: App[]) {
  const place = (app: App) => (order.includes(app.name) ? order.indexOf(app.name) : Infinity);
  return all
    .filter((app) => app.category === slug)
    .sort((a, b) => place(a) - place(b) || byStars(a, b));
}

export async function inCategory(found: Category) {
  return shelf(found, await apps());
}

export const category = (slug: string) => categories.find((category) => category.slug === slug);

/** Every tag going, the busiest first */
export async function tags() {
  const counts = new Map<string, number>();
  for (const tag of (await apps()).flatMap((app) => app.tags)) {
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([title, count]) => ({ title, slug: tagSlug(title), count }))
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
}

export async function tagged(slug: string) {
  return (await apps()).filter((app) => app.tags.some((tag) => tagSlug(tag) === slug));
}
