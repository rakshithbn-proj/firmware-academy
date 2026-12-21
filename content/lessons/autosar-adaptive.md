## Why a second platform

AUTOSAR Classic suits ECUs that read sensors and drive actuators with fixed deadlines. It is a poor fit
for the newer computers in a vehicle: ADAS controllers fusing camera and radar data, central vehicle
computers, and infotainment-adjacent domains. These run on multicore application processors with
gigabytes of memory, need to add and update functions after the car is sold, and exchange large amounts of
data over Ethernet. Static configuration, where every signal and task is fixed at build time, gets in the
way. The **Adaptive Platform**, first released by AUTOSAR in 2017, is designed for these machines.

## Classic and Adaptive compared

| | Classic Platform | Adaptive Platform |
|---|---|---|
| Hardware | Microcontroller, flash execute-in-place, KB–MB of RAM | Application processor with MMU, GB of RAM |
| Operating system | AUTOSAR OS (OSEK-based), static tasks | POSIX OS (for example Linux, QNX or another PSE51-compatible OS), processes |
| Language | C | C++ (C++14 in the original releases, newer standards later) |
| Communication | Signals in PDUs (CAN, LIN, FlexRay, Ethernet), configured statically | Services (SOME/IP, DDS or local IPC), found at run time |
| Configuration | Fixed at build time, generated code | Manifests, deployable per application |
| Updates | Reflash the whole ECU | Install or update individual applications |
| Typical real-time | Hard, microseconds to milliseconds | Soft to firm, milliseconds |
| Typical safety level | Up to ASIL D | Mostly QM to ASIL B; higher levels possible but demanding |

Most vehicles use both: Classic ECUs for actuators and sensors, and Adaptive machines for computation,
connected through Ethernet and gateways.

## Applications and functional clusters

An Adaptive application is a POSIX process. It reaches platform services through C++ APIs in the `ara`
namespace (AUTOSAR Runtime for Adaptive applications), provided by **functional clusters**:

| Functional cluster | API | Role |
|---|---|---|
| Execution Management | `ara::exec` | Starts and stops processes according to their manifests and the machine's state |
| State Management | `ara::sm` | Decides which function groups should be running (for example parking, driving, update) |
| Communication Management | `ara::com` | Service-oriented communication: proxies, skeletons, discovery |
| Diagnostics | `ara::diag` | UDS over IP (DoIP) for applications |
| Persistency | `ara::per` | Key-value and file storage that survives restarts and updates |
| Platform Health Management | `ara::phm` | Supervises applications (alive, deadline and logical checks) |
| Update and Configuration Management | `ara::ucm` | Installs, updates and removes software packages |
| Cryptography, Identity and Access | `ara::crypto`, `ara::iam` | Keys and crypto operations; which application may use which service |
| Log and Trace | `ara::log` | Logging, usually over DLT |
| Time Synchronization | `ara::tsync` | Access to synchronised time bases |

Applications use only the published APIs and POSIX's restricted PSE51 profile, not arbitrary operating
system calls, so they stay portable between platform vendors.

## ara::com: services, proxies and skeletons

A **service** is an interface made of **events** (data the server sends when it changes), **methods**
(requests with optional responses) and **fields** (a value with get, set and change notification). Code
for each service interface is generated from its description:

- the server application implements a **skeleton**, which offers the service;
- each client application uses a **proxy**, which finds the service and calls it as if it were local.

| Server (skeleton) side | Client (proxy) side |
|---|---|
| `OfferService()` makes the instance visible | `FindService()` or `StartFindService()` locates instances |
| `event.Send(sample)` publishes an event | `event.Subscribe(maxSamples)`, then `GetNewSamples()`, optionally from a receive handler |
| Implements each method as a function returning a future | Calling `proxy.method(args)` returns an `ara::core::Future` for the result |
| `StopOfferService()` withdraws the service | The proxy reports that the service has gone away |

The binding underneath is a deployment decision. The same application code can talk to a local process
through shared memory, to another machine over SOME/IP with SOME/IP-SD discovery (see the Automotive
Ethernet lesson), or over DDS. The **service instance manifest** says which binding, which SOME/IP service
and instance IDs, and which network endpoint. Because discovery happens at run time, a client written
today can use a service that a later software update adds, as long as the interface matches.

## Manifests and execution

Instead of generated configuration code, Adaptive uses **manifests**, also in ARXML:

- **Execution manifest**: how to start an application, its dependencies, and in which function group
  states it should run (for example only while driving, or only during an update).
- **Service instance manifest**: how its service interfaces map to concrete bindings and instances.
- **Machine manifest**: the machine's own configuration, such as network interfaces, function groups
  and resource groups.

Execution Management reads these at start-up and when State Management requests a new state, then
starts or stops processes in order. An application reports its own state (for example "running") back to
Execution Management, and Platform Health Management watches it with supervision checkpoints. When an
application fails its supervision, the platform can restart it or switch the function group to a degraded
state.

## What goes where

When deciding whether a function belongs on a Classic ECU or an Adaptive machine, ask:

- **Deadlines**: closing a control loop at 1 kHz with microsecond jitter is a Classic job. Planning a
  trajectory every 50 ms from fused sensor data is an Adaptive job.
- **Computation and data**: neural network inference, video and point clouds need an application
  processor, accelerators and Ethernet bandwidth.
- **Change rate**: features expected to be improved after sale benefit from Adaptive's per-application
  updates.
- **Safety level**: an actuator path that must reach ASIL D usually ends on a Classic ECU or on a safety
  island inside the SoC, even when Adaptive software makes the decision.
- **Start-up time**: some functions must work within milliseconds of power-up, before a large OS has
  booted.

A common pattern: the Adaptive machine computes the requested steering angle, and a Classic ECU next to the
actuator checks it against limits and executes it. If the Adaptive side stops responding, the Classic side
falls back to a safe state on its own.

## Common mistakes

- **Treating Adaptive as "Linux with AUTOSAR labels"**: bypassing `ara::com`, Execution Management or
  health supervision undoes the platform's portability and safety arguments.
- **Assuming discovery is instant**: clients must handle a service that isn't offered yet at start-up, or
  that disappears and returns, and not block waiting.
- **Unbounded event queues**: subscribing with a large sample count, or never fetching samples, wastes
  memory and hides that a consumer can't keep up.
- **Mismatched interface versions** between client and server after a partial update, so the service is
  found but its data is misread.
- **Putting a hard real-time loop on the Adaptive machine** without measuring worst-case latency under full
  load.

## References

- AUTOSAR, *Explanation of Adaptive Platform Design* (AUTOSAR_EXP_PlatformDesign).
- AUTOSAR, *Specification of Communication Management* (AUTOSAR_SWS_CommunicationManagement), the ara::com API.
- AUTOSAR, *Specification of Execution Management* (AUTOSAR_SWS_ExecutionManagement) and the manifest specification (AUTOSAR_TPS_ManifestSpecification).
- AUTOSAR, *SOME/IP Protocol Specification* (AUTOSAR_PRS_SOMEIPProtocol), one ara::com binding.
