plugins {
    id("com.android.application")
}

android {
    namespace = "com.mazbayid.damneditor"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.mazbayid.damneditor"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

val generatedAppIconRes = layout.buildDirectory.dir("generated/res/appIcon")

android.sourceSets.getByName("main").res.srcDir(generatedAppIconRes)

tasks.register<Copy>("prepareAppIcon") {
    from(rootProject.file("app_logo.webp"))
    into(generatedAppIconRes.map { it.dir("drawable-nodpi") })
    rename { "app_logo.webp" }
}

tasks.named("preBuild").configure {
    dependsOn("prepareAppIcon")
}

dependencies {
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("androidx.documentfile:documentfile:1.0.1")
}
