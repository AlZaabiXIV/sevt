import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val signingProps = Properties().apply {
    val f = rootProject.file("signing.properties")
    if (f.isFile) f.inputStream().use { load(it) }
}

android {
    namespace = "com.sinistero.sevt.voicecompanion"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.sinistero.sevt.voicecompanion"
        minSdk = 26
        targetSdk = 35
        versionCode = 14
        versionName = "1.3.10"
    }

    signingConfigs {
        create("release") {
            val sf = System.getenv("SEVT_KEYSTORE") ?: signingProps.getProperty("storeFile")
            if (!sf.isNullOrBlank()) {
                storeFile = file(sf)
                storePassword = System.getenv("SEVT_KEYSTORE_PASS") ?: signingProps.getProperty("storePassword")
                keyAlias = System.getenv("SEVT_KEY_ALIAS") ?: signingProps.getProperty("keyAlias")
                keyPassword = System.getenv("SEVT_KEY_PASS") ?: signingProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    lint {
        abortOnError = false
    }
}

dependencies {
    implementation("com.alphacephei:vosk-android:0.3.47")
    testImplementation("junit:junit:4.13.2")
}
