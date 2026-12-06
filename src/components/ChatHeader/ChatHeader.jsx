import { useEffect, useRef } from "react";

function ChatHeader({
  inicial,
  nombreContacto,
  menuAbierto,
  setMenuAbierto,
  configuracion,
  marcarComoLeido,
  desarchivarConversacion,
  archivarConversacion,
  eliminarConversacion,
  bloquearContacto,
  volverAChats
}) {
  const menuRef = useRef(null);

  // Cerrar al hacer clic fuera del menú.
  useEffect(() => {
    const manejarClickFuera = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target)
      ) {
        setMenuAbierto(false);
      }
    };

    const manejarEscape = (e) => {
      if (e.key === "Escape") {
        setMenuAbierto(false);
      }
    };

    document.addEventListener(
      "mousedown",
      manejarClickFuera
    );

    document.addEventListener(
      "keydown",
      manejarEscape
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        manejarClickFuera
      );

      document.removeEventListener(
        "keydown",
        manejarEscape
      );
    };
  }, [setMenuAbierto]);

  // Ejecutar opción y cerrar menú.
  const ejecutarOpcion = (accion) => {
    setMenuAbierto(false);
    accion();
  };

  return (
    <header className="chat-cabecera">
      <button
        type="button"
        className="boton-volver-chat"
        onClick={volverAChats}
        title="Volver a los chats"
      >
        ←
      </button>

      <div className="chat-avatar">{inicial}</div>

      <div className="chat-datos-contacto">
        <div className="chat-nombre">
          {nombreContacto}
        </div>

        <div className="chat-estado">
          Conversación privada
        </div>
      </div>

      <div
        className="chat-menu-contenedor"
        ref={menuRef}
      >
        <button
          type="button"
          className="chat-menu-boton"
          onClick={() => setMenuAbierto(!menuAbierto)}
          title="Opciones de conversación"
          aria-expanded={menuAbierto}
          aria-label="Opciones de conversación"
        >
          ⋮
        </button>

        {menuAbierto && (
          <div className="chat-menu">

            <button
              type="button"
              className="chat-menu-opcion"
              onClick={() =>
                ejecutarOpcion(marcarComoLeido)
              }
            >
              Marcar como leído
            </button>

            <button
              type="button"
              className="chat-menu-opcion"
              onClick={() =>
                ejecutarOpcion(
                  configuracion.archived
                    ? desarchivarConversacion
                    : archivarConversacion
                )
              }
            >
              {configuracion.archived
                ? "Desarchivar conversación"
                : "Archivar conversación"}
            </button>

            <button
              type="button"
              className="chat-menu-opcion"
              onClick={() =>
                ejecutarOpcion(eliminarConversacion)
              }
            >
              Eliminar conversación
            </button>

            <button
              type="button"
              className="chat-menu-opcion"
              onClick={() =>
                ejecutarOpcion(bloquearContacto)
              }
            >
              {configuracion.blocked
                ? "Desbloquear contacto"
                : "Bloquear contacto"}
            </button>

          </div>
        )}
      </div>
    </header>
  );
}

export default ChatHeader;