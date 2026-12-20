
    let currentSection = 0;
    const totalSections = document.querySelectorAll('.section-content').length;

    function showSection(index) {
        document.querySelectorAll('.section-content').forEach((s, i) => {
            s.classList.toggle('active', i === index);
        });
        document.querySelectorAll('.tab-btn').forEach((t, i) => {
            t.classList.toggle('active', i === index);
        });

        // Progress
        const percent = ((index + 1) / totalSections) * 100;
        document.getElementById('progressFill').style.width = percent + '%';
        document.getElementById('progressText').textContent =
            `Section ${index + 1} of ${totalSections}`;

        // Buttons
        document.getElementById('prevBtn').style.display = index === 0 ? 'none' : 'block';
        document.getElementById('nextBtn').style.display = index === totalSections - 1 ? 'none' : 'block';
        document.getElementById('submitBtn').style.display = index === totalSections - 1 ? 'block' : 'none';

        currentSection = index;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function changeSection(direction) {
        const newIndex = currentSection + direction;
        if (newIndex >= 0 && newIndex < totalSections) {
            showSection(newIndex);
        }
    }

    // Form validation before submit — SweetAlert2
document.getElementById('assessmentForm').addEventListener('submit', function(e) {
    e.preventDefault();

    const form = this;
    const sections = document.querySelectorAll('.section-content');
    let firstInvalidSection = -1;
    let unansweredCount = 0;

    // Check every section, not just the currently visible one
    sections.forEach((section, index) => {
        const textFields = section.querySelectorAll('input[type="text"][required]');

        textFields.forEach(field => {
            if (!field.value.trim()) {
                unansweredCount++;
            }
        });

        const radioNames = new Set(
            [...section.querySelectorAll('input[type="radio"][required]')]
                .map(radio => radio.name)
        );

        radioNames.forEach(name => {
            if (!section.querySelector(`input[name="${name}"]:checked`)) {
                unansweredCount++;
            }
        });

        if (unansweredCount > 0 && firstInvalidSection === -1) {
            firstInvalidSection = index;
        }
    });

    if (unansweredCount > 0) {
        showSection(firstInvalidSection);

        Swal.fire({
            icon: 'warning',
            title: 'Incomplete Assessment',
            text: `Please complete all required fields. ${unansweredCount} response(s) are still missing.`,
            confirmButtonText: 'Complete Answers',
            confirmButtonColor: '#2d8c8c'
        });

        return;
    }

    // All answers are complete
    Swal.fire({
        title: 'Submitting...',
        text: 'Analysing your responses with the Random Forest model.',
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => {
            Swal.showLoading();
        }
    });

    // Submit the form after validation
    form.submit();
    });
