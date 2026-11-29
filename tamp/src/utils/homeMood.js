/** Texto de la tarjeta compartida según el estado de su lectura. */
export function partnerMoodCaption(status, hasMood) {
  if (hasMood) return status === 'error' ? 'No se pudo actualizar' : 'Estado de hoy de tu pareja';
  if (status === 'loading') return 'Cargando…';
  if (status === 'error') return 'No disponible';
  return 'Aún no ha registrado';
}
