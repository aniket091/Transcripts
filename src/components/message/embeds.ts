export interface EmbedMedia {
  url?: string;
  proxy_url?: string;
  width?: number;
  height?: number;
}

interface ApiEmbed {
  type?: string;
  title?: string;
  url?: string;
  description?: string;
  color?: number;
  timestamp?: string;
  provider?: { name?: string; url?: string };
  author?: { name?: string; url?: string; icon_url?: string; proxy_icon_url?: string };
  footer?: { text?: string; icon_url?: string; proxy_icon_url?: string };
  image?: EmbedMedia;
  thumbnail?: EmbedMedia;
  video?: EmbedMedia;
  fields?: { name?: string; value?: string; inline?: boolean }[];
}

export interface EmbedGroup {
  embed: ApiEmbed;
  images: EmbedMedia[];
}

export function groupEmbeds(raw: unknown[]): EmbedGroup[] {
  const groups: EmbedGroup[] = [];
  for (const value of raw) {
    if (!value || typeof value !== 'object') continue;
    const embed = value as ApiEmbed;
    const previous = groups.at(-1);
    if (
      previous &&
      embed.url &&
      previous.embed.url === embed.url &&
      embed.image &&
      !embed.title &&
      !embed.description &&
      previous.images.length < 4
    ) {
      previous.images.push(embed.image);
      continue;
    }
    groups.push({ embed, images: embed.image ? [embed.image] : [] });
  }
  return groups;
}

export function fieldColumns(fields: NonNullable<ApiEmbed['fields']>): string[] {
  const columns: string[] = [];
  let row: number[] = [];
  const flush = () => {
    const width = 12 / row.length;
    row.forEach((_, i) => columns.push(`${1 + i * width} / ${1 + (i + 1) * width}`));
    row = [];
  };
  fields.forEach((field, i) => {
    if (field.inline) {
      row.push(i);
      if (row.length === 3) flush();
    } else {
      if (row.length) flush();
      columns.push('1 / 13');
    }
  });
  if (row.length) flush();
  return columns;
}
