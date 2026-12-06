CREATE TABLE CacheGeocodificacao (
    chave CHAR(64) CHARACTER SET ascii PRIMARY KEY,
    latitude DECIMAL(10,7),
    longitude DECIMAL(10,7),
    CHECK ((latitude IS NULL) = (longitude IS NULL))
);
