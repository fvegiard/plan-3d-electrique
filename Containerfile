# Runs the skill's own checks in a clean container: python3 tests/essai.py
# The tag must be the Playwright version pip installs below (browser and driver are a pair).
FROM mcr.microsoft.com/playwright:v1.65.2-noble
RUN apt-get update && apt-get install -y --no-install-recommends python3-pip && rm -rf /var/lib/apt/lists/* \
 && pip3 install --break-system-packages --no-cache-dir playwright==1.65.2
WORKDIR /skill
COPY . /skill
CMD ["python3", "tests/essai.py", "/tmp/plan3d-essai"]
