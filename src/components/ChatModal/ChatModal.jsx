import "./ChatModal.css";

function ChatModal({
  modal,
  cerrarModal,
  confirmarModal,
}) {
  if (!modal) return null;

  return (
    <div className="modal-overlay" onClick={cerrarModal}>
      <div
        className="modal-contenido"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-titulo"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="modal-titulo">{modal.titulo}</h3>
        <p>{modal.mensaje}</p>

        <div className="modal-acciones">
          {modal.cancelar && (
            <button
              type="button"
              className="modal-boton modal-cancelar"
              onClick={cerrarModal}
            >
              {modal.cancelar}
            </button>
          )}

          <button
            type="button"
            className={`modal-boton ${
              modal.peligro
                ? "modal-peligro"
                : "modal-confirmar"
            }`}
            onClick={confirmarModal}
          >
            {modal.confirmar}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ChatModal;
