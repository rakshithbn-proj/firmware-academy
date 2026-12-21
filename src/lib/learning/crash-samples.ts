// Sample dumps for the debugging assistant (PW-20): shown as "try a sample" buttons and used by tests.
// Hand-written in the formats real tools print; addresses and names are illustrative.

export const CRASH_SAMPLES = {
  hardfault: {
    label: "Cortex-M HardFault",
    text: `[HardFault]
CFSR  = 0x00008200
HFSR  = 0x40000000
MMFAR = 0xE000ED34
BFAR  = 0x00000010
R0  = 0x00000000  R1  = 0x20001F40  R2  = 0x00000004  R3 = 0x00000000
R12 = 0x00000000  LR  = 0x080012A5  PC  = 0x08001332  xPSR = 0x21000000
EXC_RETURN = 0xFFFFFFFD`,
  },
  oops: {
    label: "Linux kernel oops (arm64)",
    text: `[  112.334455] Unable to handle kernel NULL pointer dereference at virtual address 0000000000000048
[  112.334512] Mem abort info:
[  112.334530]   ESR = 0x0000000096000005
[  112.334600] Internal error: Oops: 0000000096000005 [#1] PREEMPT SMP
[  112.334650] Modules linked in: mysensor(O) i2c_dev
[  112.334700] CPU: 2 PID: 431 Comm: sensord Tainted: G           O       6.6.21 #1
[  112.334750] Hardware name: Example Board (DT)
[  112.334800] pc : mysensor_read_raw+0x2c/0x110 [mysensor]
[  112.334820] lr : iio_read_channel_info+0x10c/0x150
[  112.334900] Call trace:
[  112.334910]  mysensor_read_raw+0x2c/0x110 [mysensor]
[  112.334920]  iio_read_channel_info+0x10c/0x150
[  112.334930]  dev_attr_show+0x24/0x70
[  112.334940]  sysfs_kf_seq_show+0xa8/0x160
[  112.334950]  seq_read_iter+0x130/0x4c0
[  112.334960]  vfs_read+0x1b8/0x290
[  112.334970] Code: f9400a60 b4000140 f9402673 (b9404a60)
[  112.334980] ---[ end trace 0000000000000000 ]---`,
  },
  atomic: {
    label: "Scheduling while atomic",
    text: `[   48.100001] BUG: scheduling while atomic: kworker/0:2/97/0x00000002
[   48.100050] Modules linked in: mydrv(O)
[   48.100100] CPU: 0 PID: 97 Comm: kworker/0:2 Tainted: G        W  O       6.1.55 #1
[   48.100150] Call Trace:
[   48.100160]  <TASK>
[   48.100170]  dump_stack_lvl+0x48/0x60
[   48.100180]  __schedule_bug+0x5c/0x70
[   48.100190]  __schedule+0x6a0/0x8c0
[   48.100200]  schedule+0x5e/0xd0
[   48.100210]  schedule_preempt_disabled+0x15/0x20
[   48.100220]  __mutex_lock.constprop.0+0x2f0/0x5a0
[   48.100230]  mydrv_update+0x34/0x90 [mydrv]
[   48.100240]  </TASK>`,
  },
  log: {
    label: "Boot log with a watchdog reset",
    text: `[0.000] boot: bootloader v1.4 starting
[0.012] clock: PLL locked at 168 MHz
[0.020] flash: QSPI init ok
[0.031] app: starting sensor task
[0.540] i2c: error: timeout waiting for ACK from 0x48
[1.540] i2c: error: timeout waiting for ACK from 0x48
[2.000] reset cause: IWDG watchdog reset`,
  },
} as const;

export type CrashSampleId = keyof typeof CRASH_SAMPLES;
