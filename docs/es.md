# Dune HD

Siga y controle sus reproductores multimedia **Dune HD** desde Gladys, en su red local, mediante su protocolo
documentado IP Control: lo que se reproduce, volumen, encendido, teclas del mando, escenas al empezar o terminar una
película.

> Desarrollada sin el hardware, según la documentación del protocolo: sus comentarios son bienvenidos en el foro de
> Gladys.

## Lo que obtiene

Un dispositivo por reproductor, con:

- **Encendido**: encendido / en espera. Un reproductor en espera profunda (apagado) ya no responde en la red: aparece
  apagado y solo se despierta con su mando o su botón.
- **Pantalla**: lo que muestra el reproductor (menú, pantalla negra, reproducción de un archivo, un DVD o un Blu-ray,
  en espera, apagado).
- **Reproductor de música de Gladys 5.3**: reproducción (reproducir, pausa, detener), título, subtítulo, carátula,
  duración y posición (salto), volumen y silencio. El bloque «Música» del panel lo muestra como cualquier
  reproductor.
- **Teclas del mando** como botones: reproducir, pausa, detener, anterior, siguiente, retroceso y avance rápidos,
  flechas, OK, volver, menú principal, menú contextual, información.

El reproductor se lee cada 5 segundos; solo se envía a Gladys lo que cambia.

## Configuración

1. En cada reproductor, anote su dirección IP en **Ajustes → Información** y, preferiblemente, resérvela en su router
   (DHCP).
2. En Gladys, abra la **Configuración** de la integración e introduzca la dirección de hasta tres reproductores. Un
   modelo ATV certificado por Google (Homatics, BOXY…) usa el puerto 11080: introduzca `dirección:11080`; en estos
   modelos solo responde la aplicación Dune HD Media Center.
3. Elija el **idioma de los nombres** (funciones, textos) y guarde. Pulse **Probar los reproductores**.
4. En **Descubrir**, añada los reproductores a Gladys.

No hay nada que activar: el protocolo no pide cuenta ni contraseña. El volumen y el silencio requieren un firmware de
2011 o posterior (protocolo 2); el nombre del modelo, los títulos y la carátula, un firmware de 2019 o posterior
(protocolo 5).

## Acciones

- **Probar los reproductores**: consulta cada reproductor configurado y muestra su modelo y su firmware, o los que no
  responden.

## Escenas

Disparadores:

- **Reproducción iniciada**: el reproductor inicia una película, un archivo, un flujo o un disco, o pasa al
  siguiente. Filtro por reproductor y por medio (vídeo, audio). Variables: título, medio, nombre del reproductor.
- **Reproducción terminada**: el reproductor sale de la reproducción (fin de la película, parada, vuelta al menú,
  espera). Mismos filtros y variables.

Acciones:

- **Reproducir un medio**: inicia un medio desde su dirección en el reproductor, por ejemplo
  `smb://nas/Peliculas/pelicula.mkv`, `nfs://192.168.1.5:/volume1/Peliculas:/pelicula.mkv` o un flujo de radio
  `http://…`.
- **Pulsar una tecla**: envía una tecla del mando Dune HD (encender, poner en espera, pista de audio, subtítulos,
  zoom…).

Una escena que inicia una reproducción cuando empieza una reproducción entra en bucle: fíltrela.

## Panel

El widget **Dune HD** muestra lo que el reproductor muestra o reproduce, la posición, el volumen y cuatro botones por
prioridad: reproducir/pausa, detener y volumen durante una reproducción; si no, volumen y encendido. Cada grupo de
botones puede ocultarse en los ajustes del widget.

## Solución de problemas

- **Apagado (no responde)**: el reproductor está en espera profunda, desenchufado, o su dirección ha cambiado.
  Compruébela en **Ajustes → Información** y en la configuración.
- **El volumen queda vacío**: el firmware es demasiado antiguo para indicarlo (protocolo 1), o el reproductor solo lo
  indica durante una reproducción (protocolos 2 a 4).
- **Sin título, siempre «vídeo»**: un firmware anterior a 2011 (protocolo 1) no indica ni el archivo ni los
  títulos; tampoco se detecta el paso al archivo siguiente.
- **Una tecla no hace nada**: las teclas se envían como los códigos infrarrojos del mando; algunas solo actúan en
  ciertas pantallas o modelos.
- Más detalles en los registros: inicie la integración con `LOG_LEVEL=debug`.
