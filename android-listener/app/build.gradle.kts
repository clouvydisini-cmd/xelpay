plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Versi bisa dioverride dari workflow GitHub Actions:
//   gradle assembleDebug -PversionCode=10001 -PversionName=1.0.1
val appVersionCode = (findProperty("versionCode") as String?)?.toIntOrNull() ?: 1
val appVersionName = (findProperty("versionName") as String?) ?: "1.0.0"
// File ini di-commit ke repo (dibuat otomatis oleh GitHub Actions di build pertama).
val sharedDebugKeystore = file("debug.keystore")

android {
    namespace = "id.xelpay.listener"
    compileSdk = 35

    defaultConfig {
        applicationId = "id.xelpay.listener"
        minSdk = 24
        targetSdk = 35
        versionCode = appVersionCode
        versionName = appVersionName
    }

    signingConfigs {
        // Semua APK debug (lokal & GitHub Actions) memakai keystore yang sama
        // agar update APK tidak gagal karena signature mismatch.
        if (sharedDebugKeystore.exists()) {
            create("sharedDebug") {
                storeFile = sharedDebugKeystore
                storePassword = "android"
                keyAlias = "androiddebugkey"
                keyPassword = "android"
            }
        }
    }

    buildTypes {
        debug {
            signingConfigs.findByName("sharedDebug")?.let { signingConfig = it }
        }
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    // Hanya untuk FileProvider (buka installer APK hasil update).
    implementation("androidx.core:core:1.13.1")
}
