const TRIGGER_INTERVAL = 5 * 1000
const SHUTDOWN_INTERVAL = 60 * 1000
const NOTIFY_AT = 15 * 1000
const GRACE_TIME = 5 * 1000
const PLAYER_MIN = 2
const DEBUG = false
const DRY_RUN = false

const log = arg => console.log(`it-takes-two: ${arg}`)
const tell = (server, arg) => server.tell(`it-takes-two: ${arg}`)

function getItt(reload) {
  if (global.itt === undefined || reload) {
    // (re)set object
    global.itt = {
      nextTrigger: 0,
      stopNotified: false,
      graceEnd: null,
      graceNotified: false,
      stopAt: null,
    }
  }
  return global.itt
}

function trigger(server) {
  const itt = getItt()
  const pB = server.players
  const tick = server.nextTickTime
  itt.players = server.players.length

  if (itt.graceEnd == null) {
    // `server.nextTickTime` refers to the milliseconds elapsed **from the world creation**
    itt.graceEnd = tick + GRACE_TIME
  }

  if (tick < itt.graceEnd) {
    return
  } else if (!itt.graceNotified) {
    // notify grace time end
    itt.graceNotified = true
    tell(server, `grace time ended, you better not be a loner...`)
  }

  if (itt.players >= PLAYER_MIN) {
    if (itt.stopAt !== null) {
      itt.stopAt = null
      tell(server, `${itt.players} player(s) on server, resetting timers`)
    }
  } else {
    if (itt.stopAt == null) {
      itt.stopAt = tick + SHUTDOWN_INTERVAL
      itt.stopNotified = false
      tell(server, `less than ${PLAYER_MIN} player(s) on server, shutting down in ${Math.round(SHUTDOWN_INTERVAL/1000)} seconds`)
    }

    if (tick > itt.stopAt - NOTIFY_AT && !itt.stopNotified) {
      itt.stopNotified = true
      tell(server, `SERVER WILL SHUT DOWN IN ${NOTIFY_AT/1000} SECONDS`)
    }
    if (tick > itt.stopAt) {
      tell(server, `server is shutting down.`)
      if (DRY_RUN) {
        tell(server, "WOULD STOP SERVER. instead, reset objects")
        getItt(true)
      } else {
        server.runCommand("/stop")
      }
    }
  }
}

function printDebug(server) {
  log("debug requested")
  const itt = getItt()
  server.tell(itt)
}

// keep the logic of this callback at minimum as it degrades TPS
ServerEvents.tick(event => {
  const itt = getItt()
  const tick = event.server.nextTickTime
  if (tick > itt.nextTrigger) {
    itt.nextTrigger = tick + TRIGGER_INTERVAL
    trigger(event.server)
  }
})

// debugging hooks
if (DEBUG) {
  PlayerEvents.chat(event => {
    const msg = event.getMessage()
    if (msg == "d") {
      printDebug(event.server)
    } else if (msg == "t") {
      trigger(event.server)
    } else if (msg == "td") {
      trigger(event.server)
      printDebug(event.server)
    } else if (msg == "r") {
      // this will reset the itt object
      getItt(true)
      tell(event.server, "reset objects")
    } else if (msg.split(" ")[0] == "sd") {
      // print server properties
      const args = msg.split(" ")
      const arg = args[1]
      const server = event.server
      const keys = Array.from(Object.keys(server))
      if (arg === undefined) {
        tell(server, "↓ keys of `server` object ↓")
        tell(server, keys.join(", "))
        tell(server, "↑ keys of `server` object ↑")
      } else if (keys.includes(arg)) {
        tell(server, `found value with key "${arg}":`)
        tell(server, "=============================")
        server.tell(server[arg])
        tell(server, "=============================")
      } else {
        tell(server, `no value associated with key "${arg}"`)
      }
    }
  })
}
