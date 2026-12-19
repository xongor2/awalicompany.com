export const realEstatePath = '/real-estate';

export function propertyPath(id: string): string {
  return `${realEstatePath}?${new URLSearchParams({ property: id })}`;
}

export function getPropertyId(): string | null {
  if (window.location.pathname.replace(/\/$/, '') !== realEstatePath) return null;
  return new URLSearchParams(window.location.search).get('property') || null;
}
