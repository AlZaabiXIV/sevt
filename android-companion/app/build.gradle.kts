import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val externalSigningFile = System.getenv("SEVT_SIGNING_PROPERTIES_FILE")
val signingFile = rootProject.file(externalSigningFile ?: "signing.properties")
val signingProps = Properties().apply {
    if (signingFile.isFile) signingFile.inputStream().use { load(it) }
}

android {
    namespace = "com.sinistero.sevt.voicecompanion"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.sinistero.sevt.voicecompanion"
        minSdk = 26
        targetSdk = 35
        versionCode = 18
        versionName = "1.3.11"
    }

    signingConfigs {
        create("release") {
            val sf = System.getenv("SEVT_KEYSTORE") ?: signingProps.getProperty("storeFile")
            if (!sf.isNullOrBlank()) {
                storeFile = if (externalSigningFile != null && System.getenv("SEVT_KEYSTORE") == null) signingFile.parentFile.resolve(sf) else file(sf)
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
