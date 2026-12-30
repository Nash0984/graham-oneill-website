import data from './sources.json' with { type: 'json' };

export type SourceKey = keyof typeof data.sources;
export const CHECKED_ON = data.checkedOn;
export const getSource = (key: SourceKey) => ({ ...data.sources[key], checkedOn: CHECKED_ON });
export const ALL_SOURCES = (Object.keys(data.sources) as SourceKey[]).map(getSource);
