import type { TableColumn } from '@koma-ui/core';

export interface Member extends Record<string, unknown> {
  id: string;
  name: string;
  profile: { team: string };
  score: number;
}

export interface ValueDetail { value: string }
export interface CheckedDetail { checked: boolean; value: string }

// Property defaults also match the components' native reset attribute defaults.
export const defaultName = '';
export const defaultSubscribed = false;

export function initialMembers(): Member[] {
  return [
    { id: 'ada', name: 'Ada Lovelace', profile: { team: 'Platform' }, score: 37 },
    { id: 'grace', name: 'Grace Hopper', profile: { team: 'Infrastructure' }, score: 91 },
  ];
}

export function replacementMembers(): Member[] {
  return [
    { id: 'lin', name: 'Lin Chen', profile: { team: 'Research' }, score: 84 },
    { id: 'sam', name: 'Sam Rivera', profile: { team: 'Design' }, score: 62 },
  ];
}

export function memberColumns(replaced = false): TableColumn[] {
  return [
    { key: 'name', label: 'Name', sortable: true },
    {
      key: 'profile',
      label: replaced ? 'Squad' : 'Team',
      render(value) {
        // A real Node renderer receives the nested object, never a string attribute.
        const profile = value as Member['profile'];
        const badge = document.createElement('span');
        badge.className = 'team-badge';
        badge.dataset.testid = 'team-badge';
        badge.textContent = (replaced ? 'Updated team: ' : 'Team: ') + profile.team;
        return badge;
      },
    },
    { key: 'score', label: 'Score', sortable: true, align: 'end' },
  ];
}

export function formSubmission(form: HTMLFormElement): string {
  return JSON.stringify(Object.fromEntries(new FormData(form).entries()), null, 2);
}
