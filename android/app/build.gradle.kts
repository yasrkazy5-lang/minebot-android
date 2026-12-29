plugins {
    id("com.android.application")
}

android {
    namespace = "com.minebot.fleet"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.minebot.fleet"
        minSdk = 24
        targetSdk = 34
        versionCode = 412
        versionName = "4.1.2"
        ndk {
            abiFilters += listOf("arm64-v8a")
        }
    }

    signingConfigs {
        create("release") {
            storeFile = file("minebot.keystore")
            storePassword = "minebot2026"
            keyAlias = "minebot"
            keyPassword = "minebot2026"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
        debug {
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    packaging {
        jniLibs {
            useLegacyPackaging = false
        }
    }

    buildFeatures {
        buildConfig = false
    }
}

dependencies {
    implementation("io.github.fellow99:node-bridge:0.2.0")
    runtimeOnly("io.github.fellow99:node-runtime:24.2.0")
}
