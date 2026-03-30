var bot = require('./bot.js')
var express = require('express')
var http = require('http')
var WSS = require('websocket').server
var os =require('os') // wir müssen unser ip adresse finden

var app = express()

// Statische Ressourcen
app.use(express.static('public'))
app.use('/css', express.static(__dirname + '/public/css'))
app.use('/js', express.static(__dirname + '/public/js'))
app.use('/images', express.static(__dirname + '/public/images'))

// HTTP Server, auf dem Express und WebSocket laufen
var server = http.createServer(app)
function getIpAdress(){
  const interface=os.networkInterfaces()
  for(const name of Object.keys(interface)){
    for (const iface of interface[name]){
      if(iface.family === 'IPv4' &&!iface.internal){
        return iface.address
      }
    }
  }
  return 'localhost'
}
const PORT =8082
const HOST = '0.0.0.0' //hört auf alle netwerke interfaces
server.listen(PORT,HOST, function () {
  console.log(`Server started at http://${getIpAdress()}:${PORT}`)
})

// WebSocket-Server verbunden mit unserem HTTP-Server
var wss = new WSS({
  httpServer: server,
  autoAcceptConnections: false
})

var connections = {} // { username: connection }
var bots = {}        // { username: bot instance }

wss.on('request', function (request) {
  //request akzeptieren
  var connection = request.accept('chat', request.origin)
  connection.userName = null

  connection.on('message', function (message) {
    if (message.type !== 'utf8') return
    let data
    try {
      data = JSON.parse(message.utf8Data)
    } catch (e) {
      console.error('Ungültiges JSON:', e)
      return
    }

    switch (data.type) {
      case 'join':
        // Nutzername speichern und Verbindung speichern
        connection.userName = data.name 
        connection.userId= data.id
        connections[data.id] = connection

        // Bot erzeugen, falls nicht vorhanden
        if (!bots[data.id]) {
          bots[data.id] = new bot()
          // Falls bot.connect() existiert, hier aufrufen
          // bots[data.name].connect()
        }

        // Sende Willkommensnachricht an den neuen Nutzer
        rawName= data.name
        const displayName = rawName.match(/[a-zA-Z]+/g)?.join('') || rawName
        const welcomeMsg = JSON.stringify({
          type: 'msg',
          name: 'MegaBot',
          sender: 'MegaBot',
          msg: `Willkommen im Chat, ${displayName}!`
        })
        connection.send(welcomeMsg)

        // Sende aktualisierte Nutzerliste an alle
        const joinMsg = JSON.stringify({
          type: 'join',
          names: Object.values(connections).map(conn => ({name: conn.userName, id: conn.userId}))
        })
        Object.values(connections).forEach(conn => conn.send(joinMsg))
        break

      case 'msg':
        if (!connection.userName) {
          console.warn('Nachricht erhalten, bevor Nutzer beigetreten ist.')
          return
        }

        // Nachricht an alle Nutzer broadcasten
        const chatMsg = JSON.stringify({
          type: 'msg',
          name: connection.userName,
          msg: data.msg,
          sender: connection.userName,
          senderID: connection.userId
        })
        //Object.values(connections).forEach(conn => conn.send(chatMsg))
        connection.send(chatMsg)
        const botInstance= bots[connection.userId]
        if (botInstance) {
          const botResponse = bots[connection.userId].getMessage(data.msg)
          if (botResponse) {
            const botMsg = JSON.stringify({
              type: 'msg',
              name: 'MegaBot',
              sender: 'MegaBot',
              msg: botResponse
            })
            connection.send(botMsg)
          }
        }
        break

      default:
        console.warn('Unbekannter Nachrichtentyp:', data.type)
        break
    }
  })

  connection.on('close', () => { // uid steht hier für user id
    const uid = connection.userId
    if (uid && connections[uid]) {
      delete connections[uid]
      delete bots[uid]
      const updateMsg = JSON.stringify({
        type: 'join',
        names: Object.values(connections).map(conn => ({name:conn.userName, id:conn.userId}))
      })
      Object.values(connections).forEach(conn => conn.send(updateMsg))
      console.log(`User ${connection.userName} (ID:${uid}) hat die Verbindung getrennt`)
    }
  })
})
