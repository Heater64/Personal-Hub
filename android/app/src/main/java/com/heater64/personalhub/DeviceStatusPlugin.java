package com.heater64.personalhub;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.content.ContextCompat;
import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONObject;

/**
 * Puente del seguimiento del móvil.
 *
 * `start` guarda la sesión y las credenciales y arranca el servicio en primer
 * plano; `stop` lo apaga; `status` cuenta al panel qué permisos hay, si el
 * servicio está activo y el último estado enviado. Sin este puente la web no
 * tendría forma de saber si el seguimiento sigue vivo.
 */
// `permissions` declara el alias que usa `requestNotifications`: Capacitor
// necesita saber qué permisos pide cada alias para poder lanzar el diálogo
// del sistema desde el hilo de la actividad.
@CapacitorPlugin(
        name = "DeviceStatus",
        permissions = {
                @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
        })
public class DeviceStatusPlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        Context context = getContext();
        Long expiresAt = call.getLong("expiresAt", 0L);
        var session = new DeviceStatusService.Session(call.getString("accessToken", ""),
                call.getString("refreshToken", ""), expiresAt == null ? 0L : expiresAt);
        var config = new DeviceStatusService.Config(trimUrl(call.getString("url", "")),
                call.getString("apiOrigin", ""),
                call.getString("anonKey", ""), call.getString("userId", ""), call.getString("coupleId", ""),
                Boolean.TRUE.equals(call.getBoolean("isAdmin", false)), call.getString("name", ""),
                call.getString("avatar", ""), session, 0L, new JSONObject());
        boolean resume = Boolean.TRUE.equals(call.getBoolean("resume", false));

        getBridge().executeOnMainThread(() -> {
            if (!config.valid()) {
                resolveStart(call, "session");
                return;
            }
            if (!resume && !DeviceStatusService.isRunning()) {
                String error = DeviceStatusService.startPrerequisite(context);
                if (!error.isEmpty()) {
                    resolveStart(call, error);
                    return;
                }
            }
            if (!DeviceStatusService.configure(context, config, resume)) {
                resolveStart(call, "session");
                return;
            }
            DeviceStatusService.start(context, () -> resolveStart(call, null));
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            DeviceStatusService.stop(getContext());
            call.resolve();
        });
    }

    @PluginMethod
    public void status(PluginCall call) {
        getBridge().executeOnMainThread(() -> call.resolve(readStatus()));
    }

    @PluginMethod
    public void startJourney(PluginCall call) {
        String clientId = call.getString("clientId", "");
        String error = DeviceStatusService.startJourney(getContext(), clientId);
        if (!error.isEmpty()) {
            call.resolve(journeyState(error));
            return;
        }
        call.resolve(toJsJourneyState(DeviceStatusService.journeyState(getContext())));
    }

    @PluginMethod
    public void stopJourney(PluginCall call) {
        call.resolve(toJsJourneyState(DeviceStatusService.stopJourney(getContext())));
    }

    @PluginMethod
    public void discardJourney(PluginCall call) {
        DeviceStatusService.discardJourney(getContext());
        call.resolve(toJsJourneyState(DeviceStatusService.journeyState(getContext())));
    }

    @PluginMethod
    public void journeyStatus(PluginCall call) {
        call.resolve(toJsJourneyState(DeviceStatusService.journeyState(getContext())));
    }

    @PluginMethod
    public void journeyAutoStatus(PluginCall call) {
        call.resolve(toJsJourneyState(DeviceStatusService.journeyAutoState(getContext())));
    }

    @PluginMethod
    public void pauseJourneyAuto(PluginCall call) {
        boolean paused = Boolean.TRUE.equals(call.getBoolean("paused", true));
        call.resolve(toJsJourneyState(DeviceStatusService.setJourneyAutoPaused(getContext(), paused)));
    }

    private JSObject toJsJourneyState(JSONObject state) {
        JSObject out = new JSObject();
        if (state == null) return out;
        out.put("active", state.optBoolean("active", false));
        out.put("clientId", state.optString("clientId", ""));
        out.put("startedAt", state.optLong("startedAt", 0L));
        out.put("points", state.optJSONArray("points"));
        out.put("enabled", state.optBoolean("enabled", false));
        out.put("paused", state.optBoolean("paused", false));
        out.put("automatic", state.optBoolean("automatic", false));
        return out;
    }

    private JSObject journeyState(String error) {
        JSObject out = new JSObject();
        out.put("active", false);
        out.put("lastError", error);
        return out;
    }

    private void resolveStart(PluginCall call, String error) {
        JSObject out = trackingState(getContext());
        if (error != null) out.put("lastError", error);
        call.resolve(out);
    }

    private JSObject trackingState(Context context) {
        SharedPreferences prefs = DeviceStatusService.prefs(context);
        JSObject out = new JSObject();
        out.put("enabled", prefs.getBoolean("enabled", false));
        out.put("running", DeviceStatusService.isRunning());
        out.put("batteryPaused", prefs.getBoolean("battery_paused", false));
        out.put("lastError", prefs.getString("last_error", ""));
        return out;
    }

    private JSObject readStatus() {
        Context context = getContext();
        SharedPreferences prefs = DeviceStatusService.prefs(context);

        JSObject out = trackingState(context);
        out.put("manufacturer", Build.MANUFACTURER);
        boolean locationGranted = DeviceStatusService.hasLocationPermission(context);
        out.put("location", locationGranted ? "granted" : "denied");
        out.put("locationPrecision", DeviceStatusService.hasPreciseLocationPermission(context) ? "precise"
                : locationGranted ? "approximate" : "none");
        out.put("background", backgroundPermissionState(context));
        out.put("locationServices", locationServicesState(context));
        out.put("notifications", notificationPermissionState(context));
        out.put("partnerNotificationsEnabled", arePartnerNotificationsEnabled(context));
        out.put("batteryUnrestricted", batteryUnrestricted(context));
        out.put("lastAt", prefs.getString("last_sent_at", ""));
        out.put("lastAttemptAt", prefs.getString("last_attempt_at", ""));
        out.put("geofenceAccuracyWarning", prefs.getBoolean("geofence_accuracy_warning", false));
        out.put("facts", DeviceStatusService.deviceFacts(context));

        // La sesión que usa el servicio. El servicio renueva el token cuando
        // caduca y la web adopta el más reciente al abrir: así las dos partes
        // comparten un refresh token válido en vez de pisarse.
        var savedSession = DeviceStatusService.readSession(prefs);
        JSObject session = new JSObject();
        session.put("accessToken", savedSession.accessToken());
        session.put("refreshToken", savedSession.refreshToken());
        session.put("expiresAt", savedSession.expiresAt());
        session.put("userId", prefs.getString("user_id", ""));
        out.put("session", session);

        try {
            String raw = prefs.getString("last_data", "");
            out.put("data", raw.isEmpty() ? new JSONObject() : new JSONObject(raw));
        } catch (Exception ignored) {
            out.put("data", new JSONObject());
        }

        return out;
    }

    /**
     * Pide el permiso de avisos (Android 13+). Sin él, el aviso fijo del
     * seguimiento no se ve: el servicio sigue, pero nadie sabría que está ahí.
     */
    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if ("granted".equals(notificationPermissionState(getContext()))) {
            resolveNotifications(call);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsCallback");
    }

    @PermissionCallback
    private void notificationsCallback(PluginCall call) {
        resolveNotifications(call);
    }

    private void resolveNotifications(PluginCall call) {
        JSObject out = new JSObject();
        out.put("granted", "granted".equals(notificationPermissionState(getContext())));
        call.resolve(out);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent = new Intent(
                    Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + context.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            call.resolve();
        } catch (Exception err) {
            call.reject("No se pudieron abrir los ajustes");
        }
    }

    /** Abre la lista oficial de apps excluidas de optimización de batería. */
    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("No se pudieron abrir los ajustes de batería");
        }
    }

    /** Abre el ajuste del sistema que enciende o apaga la ubicación del móvil. */
    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("No se pudieron abrir los ajustes de ubicación");
        }
    }

    /* ==========================================
       PERMISOS
       ========================================== */

    private static String permissionState(Context context, String permission) {
        return ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED
                ? "granted"
                : "denied";
    }

    private String backgroundPermissionState(Context context) {
        // Antes de Android 10 no existía el permiso de ubicación en segundo
        // plano: con el de primer plano el servicio ya podía seguir.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return "granted";
        return permissionState(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION);
    }

    private String notificationPermissionState(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return "granted";
        return permissionState(context, Manifest.permission.POST_NOTIFICATIONS);
    }

    static boolean arePartnerNotificationsEnabled(Context context) {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;

        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return false;
        NotificationChannel channel = manager.getNotificationChannel(
                context.getString(R.string.default_notification_channel_id));
        return channel != null && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private String locationServicesState(Context context) {
        return DeviceStatusService.locationServicesState(context);
    }

    private boolean batteryUnrestricted(Context context) {
        try {
            PowerManager power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
            return power != null && power.isIgnoringBatteryOptimizations(context.getPackageName());
        } catch (Exception ignored) {
            return false;
        }
    }

    private static String trimUrl(String raw) {
        String value = raw == null ? "" : raw.trim();
        while (value.endsWith("/")) value = value.substring(0, value.length() - 1);
        return value;
    }
}
