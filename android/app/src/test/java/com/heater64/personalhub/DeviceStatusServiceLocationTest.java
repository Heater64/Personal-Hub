package com.heater64.personalhub;

import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;

import android.Manifest;
import android.content.Context;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.SystemClock;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.Shadows;
import org.robolectric.annotation.Config;
import org.robolectric.android.controller.ServiceController;
import org.robolectric.shadows.ShadowSystemClock;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.time.Duration;

@RunWith(RobolectricTestRunner.class)
public class DeviceStatusServiceLocationTest {

    @Test
    @Config(sdk = { 29, 34 })
    public void requestedRefreshKeepsWaitingWhenProviderFirstDeliversFiveDayOldLocation() throws Exception {
        Context context = RuntimeEnvironment.getApplication();
        DeviceStatusService.stop(context);
        DeviceStatusService.prefs(context).edit().clear().commit();
        Shadows.shadowOf(RuntimeEnvironment.getApplication()).grantPermissions(
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.ACCESS_FINE_LOCATION);
        LocationManager manager = context.getSystemService(LocationManager.class);
        Shadows.shadowOf(manager).setProviderEnabled(LocationManager.GPS_PROVIDER, true);
        Shadows.shadowOf(manager).setProviderEnabled(LocationManager.NETWORK_PROVIDER, true);

        ServiceController<DeviceStatusService> controller = Robolectric
                .buildService(DeviceStatusService.class).create();
        DeviceStatusService service = controller.get();
        try {
            ShadowSystemClock.advanceBy(Duration.ofDays(6));
            Method request = DeviceStatusService.class.getDeclaredMethod("requestFreshLocation");
            request.setAccessible(true);
            request.invoke(service);
            Field listenerField = DeviceStatusService.class.getDeclaredField("singleLocationListener");
            listenerField.setAccessible(true);
            LocationListener listener = (LocationListener) listenerField.get(service);
            assertNotNull("an explicit refresh starts a bounded location request", listener);

            Location cached = new Location(LocationManager.GPS_PROVIDER);
            cached.setLatitude(40.0);
            cached.setLongitude(-3.0);
            cached.setTime(System.currentTimeMillis() - 5 * 24 * 60 * 60_000L);
            cached.setElapsedRealtimeNanos(SystemClock.elapsedRealtimeNanos()
                    - Duration.ofDays(5).toNanos());
            cached.setAccuracy(10f);
            listener.onLocationChanged(cached);

            assertNotNull("an old cached fix must not finish a request for a fresh position",
                    listenerField.get(service));

            Location current = new Location(cached);
            current.setLatitude(41.0);
            current.setTime(System.currentTimeMillis());
            current.setElapsedRealtimeNanos(SystemClock.elapsedRealtimeNanos());
            ((LocationListener) listenerField.get(service)).onLocationChanged(current);
            assertNull("a fresh fix completes the one-shot request", listenerField.get(service));
        } finally {
            controller.destroy();
        }
    }
}
