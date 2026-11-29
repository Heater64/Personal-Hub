/**
 * Run both sides of an explicit refresh independently: failure to read this
 * device must not prevent asking the partner's device for a fresh location.
 */
export async function performLocationRefresh({ updateOwn, requestPartner }) {
  const ownPromise = Promise.resolve().then(updateOwn).catch(error => ({
    updated: false,
    reason: error?.message || 'location-unavailable',
  }));
  const partnerPromise = requestPartner
    ? Promise.resolve().then(requestPartner).then(response => ({
      requested: Number(response?.data?.sent ?? response?.sent) > 0,
      requestError: '',
    })).catch(error => ({
      requested: false,
      requestError: error?.message || 'request-failed',
    }))
    : Promise.resolve({ requested: false, requestError: '' });
  const [ownResult, partnerResult] = await Promise.all([ownPromise, partnerPromise]);

  const ownUpdated = ownResult?.updated === true;
  return {
    ok: ownUpdated || partnerResult.requested,
    requested: partnerResult.requested,
    ownUpdated,
    location: ownUpdated ? ownResult.location || null : null,
    reason: ownUpdated ? '' : ownResult?.reason || 'location-unavailable',
    requestError: partnerResult.requestError,
  };
}

/** El aviso distingue una petición enviada de una ubicación ya recibida. */
export function locationRefreshMessage(result) {
  const ownFailure = {
    denied: 'Activa el permiso de ubicación para compartir.',
    prompt: 'Activa el permiso de ubicación desde Ajustes.',
    timeout: 'Tu móvil no obtuvo una posición a tiempo. Vuelve a intentarlo.',
    'services-disabled': 'Activa la ubicación del dispositivo para actualizar.',
    'stale-position': 'Tu móvil devolvió una posición antigua. Vuelve a intentarlo.',
    'sharing-disabled': 'No compartes tu ubicación.',
  }[result.reason] || 'No se pudo actualizar tu ubicación. Comprueba la conexión.';
  if (result.requested) {
    return result.ownUpdated
      ? 'Pedido a su móvil. Tu posición ya está actualizada.'
      : `Pedido a su móvil. ${ownFailure}`;
  }
  if (result.ownUpdated) {
    return result.requestError
      ? 'Tu posición se actualizó, pero no se pudo pedir la suya.'
      : 'Tu ubicación está actualizada.';
  }
  return result.requestError ? `${ownFailure} No se pudo pedir la suya.` : ownFailure;
}
