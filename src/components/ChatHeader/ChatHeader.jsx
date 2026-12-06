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
        <div className="chat-nombre">{nombreContacto}</div>
        <div className="chat-estado">Conversación privada</div>
      </div>

      <div className="chat-menu-contenedor">
        <button
          type="button"
          className="chat-menu-boton"
          onClick={() => setMenuAbierto(!menuAbierto)}
          title="Opciones de conversación"
        >
          ⋮
        </button>

        {menuAbierto && (
          <div
            className="chat-menu"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="chat-menu-opcion"
              onClick={marcarComoLeido}
            >
              Marcar como leído
            </button>

            <button
              type="button"
              className="chat-menu-opcion"
              onClick={
                configuracion.archived
                  ? desarchivarConversacion
                  : archivarConversacion
              }
            >
              {configuracion.archived
                ? "Desarchivar conversación"
                : "Archivar conversación"}
            </button>

            <button
              type="button"
              className="chat-menu-opcion"
              onClick={eliminarConversacion}
            >
              Eliminar conversación
            </button>

            <button
              type="button"
              className="chat-menu-opcion"
              onClick={bloquearContacto}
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