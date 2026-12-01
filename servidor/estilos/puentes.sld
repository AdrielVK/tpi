<?xml version="1.0" encoding="UTF-8"?>
<!-- Puentes: símbolo circular. -->
<StyledLayerDescriptor version="1.0.0"
  xmlns="http://www.opengis.net/sld"
  xmlns:ogc="http://www.opengis.net/ogc"
  xmlns:xlink="http://www.w3.org/1999/xlink">
  <NamedLayer>
    <Name>puente_red_vial_puntos</Name>
    <UserStyle>
      <Name>puente_red_vial_puntos</Name>
      <Title>Puentes de la red vial</Title>
      <FeatureTypeStyle>
        <Rule>
          <Name>puente</Name>
          <Title>Puente</Title>
          <PointSymbolizer>
            <Graphic>
              <Mark>
                <WellKnownName>circle</WellKnownName>
                <Fill><CssParameter name="fill"><ogc:Function name="env"><ogc:Literal>layerColor</ogc:Literal><ogc:Literal>#ffffff</ogc:Literal></ogc:Function></CssParameter></Fill>
                <Stroke>
                  <CssParameter name="stroke">#333333</CssParameter>
                  <CssParameter name="stroke-width">1.4</CssParameter>
                </Stroke>
              </Mark>
              <Size>7</Size>
            </Graphic>
          </PointSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>
