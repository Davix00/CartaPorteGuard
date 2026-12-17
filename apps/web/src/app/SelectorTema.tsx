import { SegmentedControl, type SegmentOption } from '../ui/index.ts';
import { useTema, type PreferenciaTema } from './tema.ts';

const OPCIONES: readonly SegmentOption<PreferenciaTema>[] = [
  { value: 'sistema', label: 'Tema del sistema', icon: 'monitor', iconOnly: true },
  { value: 'claro', label: 'Tema claro', icon: 'sol', iconOnly: true },
  { value: 'oscuro', label: 'Tema oscuro', icon: 'luna', iconOnly: true },
];

/** Sistema / Claro / Oscuro; la elección se recuerda en este navegador. */
export function SelectorTema() {
  const { preferencia, cambiar } = useTema();
  return <SegmentedControl label="Tema de color" options={OPCIONES} value={preferencia} onChange={cambiar} />;
}
