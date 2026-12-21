## Why a build system at all

An embedded Linux product needs a bootloader, a kernel, a root filesystem with libraries and
applications, and a cross-toolchain that builds all of them for the target. You could assemble that by
hand once. You cannot reproduce it by hand reliably: for a second engineer, on a CI server, or two years
later when a security fix must ship. An embedded build system describes the whole image as code and
builds everything from source.

Two dominate: **Buildroot** and the **Yocto Project**.

| | Buildroot | Yocto Project |
|---|---|---|
| Model | One Kconfig `make menuconfig` tree, Makefiles per package | Layers of BitBake recipes and configuration |
| Output | A root filesystem image (plus kernel, bootloader, toolchain) | Images, packages (rpm/deb/ipk), SDKs, licence manifests, SBOMs |
| First build | Fast (often under an hour) | Slow (hours), then fast thanks to shared state cache |
| Incremental rebuilds | Changing configuration often needs a full rebuild | Fine-grained: rebuilds only what a change affects |
| Learning curve | Gentle: Make and Kconfig | Steep: BitBake, layers, overrides, many variables |
| Vendor BSP support | Some vendors | Almost every SoC vendor ships a Yocto BSP layer |
| Packages on the device | None at run time | Optional package feeds and package manager |
| Good fit | Small teams, single products, simple images | Product families, many variants, vendor BSPs, long maintenance |

The deciding factor is often the SoC vendor: if their supported BSP, GPU drivers and security
updates come as a Yocto layer, using Yocto avoids porting all of that yourself.

## Yocto in one page

The Yocto Project's reference build is **Poky**: the **BitBake** task executor plus **OpenEmbedded-Core**
metadata. You add **layers** (directories named `meta-*`) on top:

- **BSP layers** describe machines: kernel, bootloader, device trees, firmware (`meta-freescale`,
  `meta-st-stm32mp`, `meta-raspberrypi`…).
- **Distro layers** set policies: init system, C library, security flags.
- **Your product layer** holds your recipes, image definitions and changes to other layers' recipes.

Two configuration files in the build directory tie it together. `conf/bblayers.conf` lists the layers,
and `conf/local.conf` sets choices such as `MACHINE` and `DISTRO`. Examples below follow the
Scarthgap (5.0 LTS) release; details of variable syntax change between releases, so check the manual
for yours.

A **recipe** (`.bb`) describes how to fetch, configure, compile and install one piece of software. A
minimal recipe for a small C program kept next to it in the layer:

```text
# meta-acme/recipes-apps/sensord/sensord_1.0.bb
SUMMARY = "Sensor daemon"
LICENSE = "MIT"
LIC_FILES_CHKSUM = "file://${COMMON_LICENSE_DIR}/MIT;md5=0835ade698e0bcf8506ecda2f7b4f302"

SRC_URI = "file://sensord.c"
S = "${WORKDIR}"

do_compile() {
    ${CC} ${CFLAGS} ${LDFLAGS} sensord.c -o sensord
}

do_install() {
    install -d ${D}${bindir}
    install -m 0755 sensord ${D}${bindir}
}
```

- `LIC_FILES_CHKSUM` makes the build fail if the licence text changes, so licence changes never slip in
  unnoticed.
- `${CC}`, `${CFLAGS}` and `${LDFLAGS}` come from the cross-toolchain and the distro's hardening flags.
  Ignoring them (calling plain `gcc`) is a common mistake.
- `${D}` is the staging directory for this package; `${bindir}` is `/usr/bin`.
- Real projects usually fetch from git with a pinned `SRCREV`, and `inherit cmake` or `inherit meson`
  instead of writing `do_compile` by hand.

To get it into the image, add it to your image recipe (or, for a quick test, to `local.conf`):

```text
IMAGE_INSTALL:append = " sensord"
```

The leading space matters: `:append` concatenates strings exactly as written.

**Changing someone else's recipe** is done with a `.bbappend` in your layer, never by editing their
layer. Adding a kernel configuration fragment to a BSP's kernel is a typical example:

```text
# meta-acme/recipes-kernel/linux/linux-imx_%.bbappend
FILESEXTRAPATHS:prepend := "${THISDIR}/files:"
SRC_URI:append = " file://enable-can.cfg"
```

```text
# meta-acme/recipes-kernel/linux/files/enable-can.cfg
CONFIG_CAN=y
CONFIG_CAN_FLEXCAN=y
```

Fragments state only what you change, so they keep working when the BSP's base configuration moves to
a new kernel version. `bitbake -c menuconfig virtual/kernel` followed by `bitbake -c diffconfig
virtual/kernel` produces a fragment from interactive changes. `devtool modify` and `devtool add` give
you a working source tree for a recipe and turn your edits into patches and recipes.

## Buildroot in one page

Buildroot is configured like the kernel: `make menuconfig`, and the result is saved as a defconfig.
Keep your own packages, defconfigs, board files and patches in a **br2-external** tree outside the
Buildroot source, so Buildroot itself can be upgraded cleanly.

A package is two files. `Config.in` adds the menu option:

```text
config BR2_PACKAGE_SENSORD
	bool "sensord"
	help
	  Sensor daemon.
```

`sensord.mk` says how to build and install it:

```make
SENSORD_VERSION = 1.0
SENSORD_SITE = $(BR2_EXTERNAL_ACME_PATH)/src/sensord
SENSORD_SITE_METHOD = local
SENSORD_LICENSE = MIT

define SENSORD_BUILD_CMDS
	$(TARGET_CC) $(TARGET_CFLAGS) $(TARGET_LDFLAGS) $(@D)/sensord.c -o $(@D)/sensord
endef

define SENSORD_INSTALL_TARGET_CMDS
	$(INSTALL) -D -m 0755 $(@D)/sensord $(TARGET_DIR)/usr/bin/sensord
endef

$(eval $(generic-package))
```

`BR2_EXTERNAL_ACME_PATH` exists because the external tree's `external.desc` declares `name: ACME`.
Infrastructures such as `cmake-package` and `autotools-package` replace the hand-written commands for
common build systems. Kernel configuration fragments are listed in
`BR2_LINUX_KERNEL_CONFIG_FRAGMENT_FILES`.

One Buildroot rule surprises newcomers: it does not track which packages a configuration change
affects. After changing toolchain or global options, run a full clean build.

## Reproducible, maintainable images

Whichever tool you choose, the same practices separate a product build from a demo:

- **Pin every input.** Exact layer commits (with a tool such as `kas` or a `repo` manifest) for Yocto;
  a fixed Buildroot release and your external tree in git. "Latest" in a product build is a bug.
- **Mirror the sources.** Upstream download sites disappear. Keep a downloads mirror (Yocto's
  `DL_DIR` and `PREMIRRORS`; Buildroot's `BR2_DL_DIR` and primary site) so a build in five years still
  works, and a CI build that sets `BB_NO_NETWORK` proves it.
- **Cache build results.** Yocto's shared-state cache (`SSTATE_DIR`, or a shared sstate mirror) turns
  hours into minutes on CI and for new team members.
- **Keep configuration as fragments and appends**, never edits to vendor layers or Buildroot itself.
- **Track licences and components.** Yocto generates licence manifests and SPDX SBOMs, and can refuse
  licences you cannot ship (`INCOMPATIBLE_LICENSE = "GPL-3.0*"`). Buildroot's `make legal-info` collects
  licences and sources. Customers and regulations increasingly require an SBOM, and you need one to
  answer "are we affected by this CVE?".
- **Build an SDK.** `bitbake -c populate_sdk <image>` (Yocto) or `make sdk` (Buildroot) gives
  application developers the exact toolchain and libraries of the image, without building the image.

## References

- Yocto Project, *Yocto Project Reference Manual* and *Development Tasks Manual* (docs.yoctoproject.org).
- Buildroot, *The Buildroot user manual* (buildroot.org/downloads/manual/manual.html).
- Reproducible Builds project, documentation at reproducible-builds.org.
