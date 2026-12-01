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

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
}

val copyDamnEditorIcon by tasks.registering(Copy::class) {
    from(rootProject.file("app_logo.webp"))
    into(layout.buildDirectory.dir("generated/damnEditorIcon"))
    rename { "app_logo.webp" }
}

android.sourceSets["main"].res.srcDir(layout.buildDirectory.dir("generated/damnEditorRes"))

tasks.register<Copy>("prepareDamnEditorIcon") {
    dependsOn(copyDamnEditorIcon)
    from(copyDamnEditorIcon)
    into(layout.buildDirectory.dir("generated/damnEditorRes/drawable-nodpi"))
}

tasks.named("preBuild").configure {
    dependsOn("prepareDamnEditorIcon")
}
