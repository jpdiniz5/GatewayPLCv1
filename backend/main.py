"""
PLC Gateway - Entry Point
Desenvolvido por: João Paulo Diniz Guedes dos Santos
E-mail: jpdiniz5@gmail.com | WhatsApp: 49 991208836
"""

import uvicorn
from core.config.settings import get_settings

settings = get_settings()

if __name__ == "__main__":
    uvicorn.run(
        "api.main:app",
        host=settings.API_HOST,
        port=settings.API_PORT,
        workers=1,          # snap7 is NOT fork-safe — always single worker
        reload=settings.DEBUG,
        log_level=settings.LOG_LEVEL.lower(),
        access_log=settings.DEBUG,
    )
