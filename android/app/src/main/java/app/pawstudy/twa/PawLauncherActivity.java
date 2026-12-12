package app.pawstudy.twa;

import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;

import com.google.androidbrowserhelper.trusted.LauncherActivity;
import com.google.androidbrowserhelper.trusted.SessionStore;
import com.google.androidbrowserhelper.trusted.SharedPreferencesTokenStore;
import com.google.androidbrowserhelper.trusted.TwaLauncher;

/**
 * Opens PawStudy in Chrome whenever the phone has it, rather than in the default browser.
 *
 * On Samsung phones the default browser is often Samsung Internet, whose dark mode repaints
 * every site in dark colours and offers sites no way to opt out: the theme Ilhem chose would
 * change with the phone's dark mode. Chrome keeps it, as the site asks (color-scheme « only »).
 * Without Chrome (missing or disabled), the library's usual choice applies.
 */
public class PawLauncherActivity extends LauncherActivity {
    static final String CHROME = "com.android.chrome";

    @Override
    protected TwaLauncher createTwaLauncher() {
        if (!isEnabled(CHROME)) return super.createTwaLauncher();
        return new TwaLauncher(this, CHROME, SessionStore.makeSessionId(getTaskId()),
                new SharedPreferencesTokenStore(this));
    }

    private boolean isEnabled(String packageName) {
        try {
            ApplicationInfo info = getPackageManager().getApplicationInfo(packageName, 0);
            return info.enabled;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }
}
